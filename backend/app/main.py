from fastapi import FastAPI, Depends, Form, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import hashlib
import uuid

from app.database import Base, engine, get_db
from app.models.db_models import Case, AuditLog

# Create SQLite tables automatically
Base.metadata.create_all(bind=engine)

app = FastAPI(title="CloudTrail Forensics API")

# Allow React frontend (localhost:5173) to call FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/cases")
def list_cases(db: Session = Depends(get_db)):
    return db.query(Case).order_by(Case.created_at.desc()).all()

@app.post("/api/cases/init")
async def init_case(
    case_id: str = Form(...),
    analyst_name: str = Form(...),
    file: UploadFile = File(None),
    demo: bool = Form(False),
    db: Session = Depends(get_db),
):
    if demo or file is None:
        filename = "synthetic_breach_demo.json"
        sha256_hash = hashlib.sha256(f"demo-{case_id}".encode()).hexdigest()
        total_events = 129
        anomalies_found = 9
        action = "DEMO_LOADED"
    else:
        contents = await file.read()
        filename = file.filename
        sha256_hash = hashlib.sha256(contents).hexdigest()
        total_events = 0
        anomalies_found = 0
        action = "CASE_CREATED"

    unique_case_id = case_id.strip() or f"INC-{uuid.uuid4().hex[:6].upper()}"

    # Prevent duplicate Case ID error
    existing = db.query(Case).filter(Case.case_id == unique_case_id).first()
    if existing:
        unique_case_id = f"{unique_case_id}-{uuid.uuid4().hex[:4].upper()}"

    new_case = Case(
        case_id=unique_case_id,
        analyst_name=analyst_name.strip(),
        filename=filename,
        sha256_hash=sha256_hash,
        total_events=total_events,
        anomalies_found=anomalies_found,
    )
    db.add(new_case)
    db.add(AuditLog(case_id=unique_case_id, analyst_name=analyst_name.strip(), action=action))
    db.commit()
    db.refresh(new_case)
    return new_case