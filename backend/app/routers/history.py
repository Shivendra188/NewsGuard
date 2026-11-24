
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import FactCheckHistory
from app.services.history_service import calculate_verdict_counts

router = APIRouter(
    prefix="/api/history",
    tags=["Fact Check History"]
)


def serialize_history_record(record):
    try:
        result = json.loads(record.full_result or "{}")
    except (json.JSONDecodeError, TypeError):
        result = {}

    counts = calculate_verdict_counts(result)

    return {
        "id": record.id,
        "article_title": record.article_title,
        "article_url": record.article_url,
        "prediction": record.prediction,
        "total_claims": len(
            (result.get("fact_check") or {}).get("results") or []
        ),
        "total_evidence": record.total_evidence or 0,
        "supported_count": counts["supported"],
        "contradicted_count": counts["contradicted"],
        "uncertain_count": counts["uncertain"],
        "created_at": (
            record.created_at.isoformat()
            if record.created_at else None
        )
    }


@router.get("/")
def get_history(db: Session = Depends(get_db)):
    records = (
        db.query(FactCheckHistory)
        .order_by(FactCheckHistory.created_at.desc())
        .all()
    )

    return {
        "success": True,
        "total": len(records),
        "history": [
            serialize_history_record(record)
            for record in records
        ]
    }


@router.get("/{history_id}")
def get_history_detail(
    history_id: int,
    db: Session = Depends(get_db)
):
    record = (
        db.query(FactCheckHistory)
        .filter(FactCheckHistory.id == history_id)
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="History record not found"
        )

    try:
        result = json.loads(record.full_result or "{}")
    except (json.JSONDecodeError, TypeError):
        result = {}

    counts = calculate_verdict_counts(result)

    return {
        "success": True,
        "id": record.id,
        "created_at": (
            record.created_at.isoformat()
            if record.created_at else None
        ),
        "supported_count": counts["supported"],
        "contradicted_count": counts["contradicted"],
        "uncertain_count": counts["uncertain"],
        "result": result
    }


@router.delete("/{history_id}")
def delete_history(
    history_id: int,
    db: Session = Depends(get_db)
):
    record = (
        db.query(FactCheckHistory)
        .filter(FactCheckHistory.id == history_id)
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="History record not found"
        )

    db.delete(record)
    db.commit()

    return {
        "success": True,
        "message": "History record deleted successfully"
    }
