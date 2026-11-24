
import json

from app.models import FactCheckHistory


def calculate_verdict_counts(result):
    fact_check = result.get("fact_check") or {}
    claim_results = fact_check.get("results") or []

    counts = {
        "supported": 0,
        "contradicted": 0,
        "uncertain": 0,
    }

    for item in claim_results:
        verdict = str(
            item.get("overall_assessment") or ""
        ).strip().lower().replace("-", "_").replace(" ", "_")

        if verdict == "supported":
            counts["supported"] += 1
        elif verdict == "contradicted":
            counts["contradicted"] += 1
        elif verdict in ("uncertain", "conflicting_evidence"):
            counts["uncertain"] += 1

    return counts


def save_fact_check_history(db, result):
    article = result.get("article") or {}
    ml_prediction = result.get("ml_prediction") or {}
    evidence = result.get("evidence_retrieved") or {}
    fact_check = result.get("fact_check") or {}

    counts = calculate_verdict_counts(result)

    record = FactCheckHistory(
        article_title=article.get("title") or "Untitled article",
        article_url=article.get("url") or "",
        prediction=ml_prediction.get("prediction") or "Unknown",
        total_claims=len(fact_check.get("results") or []),
        total_evidence=evidence.get("total_evidence") or 0,
        supported_count=counts["supported"],
        contradicted_count=counts["contradicted"],
        uncertain_count=counts["uncertain"],
        full_result=json.dumps(result, ensure_ascii=False),
    )

    try:
        db.add(record)
        db.commit()
        db.refresh(record)

        print(
            f"History saved: ID={record.id}, "
            f"Supported={counts['supported']}, "
            f"Contradicted={counts['contradicted']}, "
            f"Uncertain/Conflicting={counts['uncertain']}"
        )

        return record.id

    except Exception:
        db.rollback()
        raise
