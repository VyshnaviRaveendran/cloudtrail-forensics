from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import ipaddress
from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest


HIGH_RISK_RULES: dict[str, tuple[float, str, str]] = {
    "CreateAccessKey": (0.92, "Persistence", "T1098"),
    "PutUserPolicy": (0.94, "Privilege Escalation", "T1098"),
    "PutRolePolicy": (0.94, "Privilege Escalation", "T1098"),
    "AttachUserPolicy": (0.90, "Privilege Escalation", "T1098"),
    "PutBucketPolicy": (0.88, "Impact", "T1530"),
    "DeleteTrail": (0.98, "Defense Evasion", "T1562.008"),
    "StopLogging": (0.97, "Defense Evasion", "T1562.008"),
}


@dataclass
class ScoredEvent:
    event_time: str
    event_source: str
    event_name: str
    principal: str
    source_ip: str
    risk_score: float
    flagged: bool
    tactic: str
    mitre_id: str
    reason: str


def _is_private_ip(ip_str: str) -> bool:
    try:
        return ipaddress.ip_address(ip_str).is_private
    except ValueError:
        return False


def _hour_from_iso(ts: str) -> int:
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).hour
    except ValueError:
        return 12


def _extract_features(records: list[dict[str, Any]]) -> np.ndarray:
    service_map: dict[str, int] = {}
    actor_counts: dict[str, int] = {}
    for rec in records:
        actor = (rec.get("userIdentity") or {}).get("userName") or "unknown"
        actor_counts[actor] = actor_counts.get(actor, 0) + 1

    rows: list[list[float]] = []
    for rec in records:
        src = rec.get("eventSource") or ""
        if src not in service_map:
            service_map[src] = len(service_map) + 1
        actor = (rec.get("userIdentity") or {}).get("userName") or "unknown"
        ip_str = rec.get("sourceIPAddress") or ""
        hour = _hour_from_iso(rec.get("eventTime") or "")
        is_off_hours = 1.0 if (hour < 6 or hour >= 21) else 0.0
        is_external_ip = 0.0 if _is_private_ip(ip_str) else 1.0
        has_params = 1.0 if rec.get("requestParameters") else 0.0

        rows.append([
            float(service_map[src]),
            float(actor_counts[actor]),
            is_external_ip,
            is_off_hours,
            has_params,
        ])
    return np.array(rows, dtype=np.float64)


def score_cloudtrail_records(
    records: list[dict[str, Any]],
    threshold: float = 0.70,
) -> list[ScoredEvent]:
    if not records:
        return []

    features = _extract_features(records)
    if len(records) >= 5:
        contamination = min(0.5, max(0.05, 0.2))
        model = IsolationForest(
            n_estimators=100,
            contamination=contamination,
            random_state=42,
        )
        model.fit(features)
        # decision_function: lower/negative means more anomalous
        raw_norm = np.clip(0.5 - model.decision_function(features), 0.0, 1.0)
    else:
        raw_norm = np.zeros(len(records), dtype=np.float64)

    results: list[ScoredEvent] = []
    for idx, rec in enumerate(records):
        event_name = rec.get("eventName") or "UnknownEvent"
        event_source = rec.get("eventSource") or "unknown"
        event_time = rec.get("eventTime") or ""
        source_ip = rec.get("sourceIPAddress") or "0.0.0.0"
        principal = (
            (rec.get("userIdentity") or {}).get("userName")
            or (rec.get("userIdentity") or {}).get("type")
            or "unknown"
        )

        ml_score = float(raw_norm[idx])
        if event_name in HIGH_RISK_RULES:
            rule_score, tactic, mitre_id = HIGH_RISK_RULES[event_name]
            final_score = round(min(0.99, 0.75 * rule_score + 0.25 * max(rule_score, ml_score)), 2)
            reason = f"Rule ({mitre_id}) + IsolationForest context"
        else:
            final_score = round(ml_score, 2)
            tactic = "Discovery / Baseline"
            mitre_id = "T1087"
            reason = "IsolationForest behavioral score"

        results.append(
            ScoredEvent(
                event_time=event_time,
                event_source=event_source,
                event_name=event_name,
                principal=principal,
                source_ip=source_ip,
                risk_score=final_score,
                flagged=final_score >= threshold,
                tactic=tactic,
                mitre_id=mitre_id,
                reason=reason,
            )
        )

    return results