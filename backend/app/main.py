from fastapi import FastAPI, Depends, Form, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import hashlib
import json
import uuid

from app.database import Base, engine, get_db
from app.models.db_models import Case, AuditLog

# Create MySQL tables automatically if they do not exist
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CloudTrail Forensics API")

# Allow React frontend (localhost:5173) to call FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

HIGH_RISK_EVENTS = {
    "AssumeRole": {"tactic": "Privilege Escalation", "score": 0.91},
    "AttachRolePolicy": {"tactic": "Privilege Escalation", "score": 0.96},
    "PutUserPolicy": {"tactic": "Privilege Escalation", "score": 0.94},
    "CreateAccessKey": {"tactic": "Persistence", "score": 0.92},
    "PutBucketPolicy": {"tactic": "Impact", "score": 0.88},
    "StopLogging": {"tactic": "Defense Evasion", "score": 0.99},
    "DeleteTrail": {"tactic": "Defense Evasion", "score": 0.98},
    "GetObject": {"tactic": "Exfiltration", "score": 0.89},
}

DEMO_EVENTS = [
    {
        "time": "2026-12-26T20:15:36Z",
        "user": "alice-dev",
        "ip": "185.220.101.42",
        "event": "AssumeRole",
        "event_name": "AssumeRole",
        "resource": None,
        "tactic": "Privilege Escalation",
        "score": 0.91,
    },
    {
        "time": "2026-12-26T20:15:54Z",
        "user": "alice-dev",
        "ip": "185.220.101.42",
        "event": "AttachRolePolicy",
        "event_name": "AttachRolePolicy",
        "resource": None,
        "tactic": "Privilege Escalation",
        "score": 0.96,
    },
    {
        "time": "2026-12-26T20:16:04Z",
        "user": "alice-dev",
        "ip": "185.220.101.42",
        "event": "CreateAccessKey",
        "event_name": "CreateAccessKey",
        "resource": None,
        "tactic": "Persistence",
        "score": 0.92,
    },
    {
        "time": "2026-12-26T20:16:12Z",
        "user": "alice-dev",
        "ip": "185.220.101.42",
        "event": "StopLogging",
        "event_name": "StopLogging",
        "resource": None,
        "tactic": "Defense Evasion",
        "score": 0.99,
    },
    {
        "time": "2026-12-26T20:16:48Z",
        "user": "alice-dev",
        "ip": "185.220.101.42",
        "event": "GetObject (payroll_2026.csv)",
        "event_name": "GetObject",
        "resource": "payroll_2026.csv",
        "tactic": "Exfiltration",
        "score": 0.89,
    },
]


def parse_cloudtrail_bytes(contents: bytes) -> tuple[int, list[dict]]:
    """Safely parse CloudTrail JSON bytes and extract flagged high-risk events."""
    try:
        decoded = contents.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Uploaded file is not valid UTF-8 text: {exc}")

    try:
        payload = json.loads(decoded)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid JSON file: {exc.msg}")

    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="CloudTrail JSON must be an object containing a 'Records' array.")

    raw_records = payload.get("Records")
    if raw_records is None or not isinstance(raw_records, list):
        return 0, []

    flagged_events: list[dict] = []
    for record in raw_records:
        if not isinstance(record, dict):
            continue

        event_time = str(record.get("eventTime") or "unknown")
        raw_event_name = record.get("eventName")
        event_name = str(raw_event_name).strip() if isinstance(raw_event_name, str) and raw_event_name.strip() else "unknown"

        user_identity = record.get("userIdentity")
        if isinstance(user_identity, dict):
            raw_user = user_identity.get("userName") or user_identity.get("type") or "unknown"
            user = str(raw_user).strip() if str(raw_user).strip() else "unknown"
        else:
            user = "unknown"

        raw_ip = record.get("sourceIPAddress")
        source_ip = str(raw_ip).strip() if raw_ip is not None and str(raw_ip).strip() else "unknown"

        request_params = record.get("requestParameters")
        resource = None
        if isinstance(request_params, dict):
            raw_key = request_params.get("key")
            if raw_key is not None and str(raw_key).strip():
                resource = str(raw_key).strip()

        if event_name in HIGH_RISK_EVENTS:
            rule = HIGH_RISK_EVENTS[event_name]
            display_event = f"{event_name} ({resource})" if resource else event_name
            flagged_events.append(
                {
                    "time": event_time,
                    "user": user,
                    "ip": source_ip,
                    "event": display_event,
                    "event_name": event_name,
                    "resource": resource,
                    "tactic": rule["tactic"],
                    "score": rule["score"],
                }
            )

    flagged_events.sort(key=lambda item: item["time"])
    return len(raw_records), flagged_events


@app.get("/api/cases")
def list_cases(db: Session = Depends(get_db)):
    return db.query(Case).order_by(Case.created_at.desc(), Case.id.desc()).all()


@app.post("/api/cases/init")
async def init_case(
    case_id: str = Form(...),
    analyst_name: str = Form(...),
    file: UploadFile = File(None),
    demo: bool = Form(False),
    db: Session = Depends(get_db),
):
    clean_analyst = analyst_name.strip()
    if not clean_analyst:
        raise HTTPException(status_code=400, detail="Analyst name is required.")

    if demo:
        filename = "synthetic_breach_demo.json"
        sha256_hash = hashlib.sha256(f"demo-{case_id.strip()}".encode("utf-8")).hexdigest()
        events = [dict(event) for event in DEMO_EVENTS]
        total_events = 129
        anomalies_found = len(events)
        action = "DEMO_LOADED"
    elif file is not None:
        contents = await file.read()
        if not contents:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        filename = file.filename or "uploaded_cloudtrail.json"
        sha256_hash = hashlib.sha256(contents).hexdigest()
        total_events, events = parse_cloudtrail_bytes(contents)
        anomalies_found = len(events)
        action = "CASE_CREATED"
    else:
        raise HTTPException(
            status_code=400,
            detail="Please upload a CloudTrail .json file or click Load Demo Case.",
        )

    high_risk_principals = len({event["user"] for event in events})
    tactics_count = len({event["tactic"] for event in events})

    unique_case_id = case_id.strip() or f"INC-{uuid.uuid4().hex[:6].upper()}"

    # Prevent duplicate Case ID error
    existing = db.query(Case).filter(Case.case_id == unique_case_id).first()
    if existing:
        unique_case_id = f"{unique_case_id}-{uuid.uuid4().hex[:4].upper()}"

    new_case = Case(
        case_id=unique_case_id,
        analyst_name=clean_analyst,
        filename=filename,
        sha256_hash=sha256_hash,
        total_events=total_events,
        anomalies_found=anomalies_found,
    )
    try:
        db.add(new_case)
        db.flush()  # ensures parent row is staged before FK check

        audit = AuditLog(
            case_id=unique_case_id,
            analyst_name=clean_analyst,
            action=action,
        )
        db.add(audit)
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(new_case)
    return {
        "id": new_case.id,
        "case_id": new_case.case_id,
        "analyst_name": new_case.analyst_name,
        "filename": new_case.filename,
        "sha256_hash": new_case.sha256_hash,
        "total_events": new_case.total_events,
        "anomalies_found": new_case.anomalies_found,
        "high_risk_principals": high_risk_principals,
        "tactics_count": tactics_count,
        "events": events,
        "created_at": new_case.created_at.isoformat() if new_case.created_at else None,
    }
