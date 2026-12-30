import json
from pathlib import Path
import pandas as pd




        normalized.append({
            "event_id": r.get("eventID", ""),
            "event_time": r.get("eventTime", ""),
            "event_source": r.get("eventSource", ""),
            "event_name": r.get("eventName", ""),
            "aws_region": r.get("awsRegion", ""),
            "source_ip": r.get("sourceIPAddress", ""),
            "user_agent": r.get("userAgent", ""),
            "user_type": user_id.get("type", ""),
            "user_name": user_id.get("userName") or user_id.get("arn", "").split("/")[-1] or "unknown",
            "user_arn": user_id.get("arn", ""),
            "error_code": r.get("errorCode", None),
            "target_bucket": req_params.get("bucketName", None),
            "target_role": req_params.get("roleArn") or req_params.get("roleName", None),
            "request_params": json.dumps(req_params),
            "is_attack_label": 1 if r.get("_simulationLabel") == "ATTACK" else 0,
        })

    df = pd.DataFrame(normalized)
    if not df.empty:
        df["event_time"] = pd.to_datetime(df["event_time"], utc=True, errors="coerce")
        df = df.sort_values("event_time").reset_index(drop=True)
    return df