
import os
import json

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, HttpUrl

from app.database import Base, engine, SessionLocal
from app.routers import history
from app.services.history_service import save_fact_check_history

from ml.predict import predict_news

from app.services.article_extractor import extract_article
from app.services.claim_extractor import extract_claims
from app.services.evidence_retriever import search_multiple_claims

from app.services.fact_checker import (
    fact_check_claims,
    run_ml_prediction
)


# =====================================
# 1. APPLICATION CONFIGURATION
# =====================================

app = FastAPI(
    title="NewsGuard API",
    description="AI-powered News Detection and Fact Checking System",
    version="1.0.0"
)

# Create SQLite tables
Base.metadata.create_all(bind=engine)

# Register history routes
app.include_router(history.router)


# =====================================
# 2. CORS CONFIGURATION
# =====================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================
# 3. REQUEST SCHEMAS
# =====================================

class NewsRequest(BaseModel):

    headline: str = Field(
        default="",
        max_length=1000
    )

    article: str = Field(
        min_length=30,
        max_length=200000
    )


class URLRequest(BaseModel):

    url: HttpUrl


# =====================================
# 4. ROOT API
# =====================================

@app.get("/")
def home():

    return {
        "message": "Welcome to NewsGuard API",
        "status": "running"
    }


# =====================================
# 5. HEALTH CHECK
# =====================================

@app.get("/api/health")
def health():

    return {
        "status": "online",
        "model": "SVM + NLI",
        "message": "NewsGuard is working"
    }


# =====================================
# 6. NEWS TEXT PREDICTION
# =====================================

@app.post("/api/news/predict")
def predict(request: NewsRequest):

    try:

        result = predict_news(
            request.headline,
            request.article
        )

        return {
            "success": True,
            "headline": request.headline,
            **result
        }

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        print("Prediction error:", error)

        raise HTTPException(
            status_code=500,
            detail="Prediction failed"
        )


# =====================================
# 7. NEWS URL ANALYZER
# =====================================

@app.post("/api/news/analyze-url")
def analyze_url(request: URLRequest):

    try:

        article_data = extract_article(
            str(request.url)
        )

        if not article_data.get("success"):

            raise HTTPException(
                status_code=400,
                detail=article_data.get(
                    "error",
                    "Could not extract article."
                )
            )

        prediction = predict_news(
            article_data["title"],
            article_data["text"]
        )

        return {

            "success": True,

            "article": {

                "url": article_data["url"],

                "title": article_data["title"],

                "text": article_data["text"],

                "word_count": article_data["word_count"],

                "source": article_data["source"]

            },

            "analysis": prediction

        }

    except HTTPException:
        raise

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        print("URL analysis error:", error)

        raise HTTPException(
            status_code=500,
            detail="URL analysis failed"
        )


# =====================================
# 8. COMPLETE AI FACT CHECKING
# =====================================

@app.post("/api/news/fact-check-url")
def fact_check_url(request: URLRequest):

    db = None

    try:

        print("\n========== NEWSGUARD FACT CHECK ==========")

        # ---------------------------------
        # STEP 1: ARTICLE EXTRACTION
        # ---------------------------------

        print("Step 1: Extracting article...")

        article_data = extract_article(
            str(request.url)
        )

        if not article_data.get("success"):

            raise HTTPException(
                status_code=400,
                detail=article_data.get(
                    "error",
                    "Could not extract article."
                )
            )

        article_text = article_data.get(
            "text",
            ""
        )

        article_title = article_data.get(
            "title",
            ""
        )

        if len(article_text.strip()) < 30:

            raise HTTPException(
                status_code=400,
                detail="Extracted article text is too short."
            )

        # ---------------------------------
        # STEP 2: CLAIM EXTRACTION
        # ---------------------------------

        print("Step 2: Extracting claims...")

        claims_data = extract_claims(
            article_text
        )

        claims = claims_data.get(
            "claims",
            []
        )[:5]

        if not claims:

            raise HTTPException(
                status_code=400,
                detail="No verifiable claims found."
            )

        claims_data["claims"] = claims

        claims_data["claims_count"] = len(
            claims
        )

        # ---------------------------------
        # STEP 3: EVIDENCE RETRIEVAL
        # ---------------------------------

        print("Step 3: Searching external evidence...")

        evidence_data = search_multiple_claims(
            claims,
            max_results=3
        )

        search_results = evidence_data.get(
            "results",
            []
        )

        # ---------------------------------
        # STEP 4: NLI FACT CHECKING
        # ---------------------------------

        print("Step 4: Running NLI fact checker...")

        fact_check_data = fact_check_claims(
            claims,
            search_results
        )

        # ---------------------------------
        # STEP 5: SVM PREDICTION
        # ---------------------------------

        print("Step 5: Running SVM prediction...")

        ml_prediction = run_ml_prediction(
            {
                "title": article_title,
                "text": article_text
            }
        )

        # ---------------------------------
        # BUILD API RESPONSE
        # ---------------------------------

        response_data = {

            "success": True,

            "article": {

                "title": article_title,

                "url": article_data["url"],

                "word_count": article_data["word_count"]

            },

            "ml_prediction": ml_prediction,

            "claims_extracted": claims_data,

            "evidence_retrieved": {

                "total_claims": evidence_data.get(
                    "total_claims",
                    len(claims)
                ),

                "total_evidence": evidence_data.get(
                    "total_evidence",
                    0
                )

            },

            "fact_check": fact_check_data

        }

        # ---------------------------------
        # STEP 6: SAVE HISTORY
        # ---------------------------------

        print("Step 6: Saving fact-check history...")

        db = SessionLocal()

        try:

            history_id = save_fact_check_history(
                db,
                response_data
            )

            response_data["history_id"] = history_id

            response_data["history_saved"] = True

            print(
                f"History saved successfully. ID: {history_id}"
            )

        except Exception as error:

            db.rollback()

            print(
                "History save failed:",
                error
            )

            response_data["history_saved"] = False

        print("========== FACT CHECK COMPLETED ==========")

        return response_data

    except HTTPException:
        raise

    except ValueError as error:

        print("Validation error:", error)

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        print("Fact-check error:", error)

        raise HTTPException(
            status_code=500,
            detail="Internal fact-checking error."
        )

    finally:

        if db is not None:
            db.close()


# =====================================
# 9. MODEL ANALYTICS METRICS
# =====================================

@app.get("/api/model/metrics")
def model_metrics():

    base_dir = os.path.dirname(
        os.path.dirname(
            os.path.abspath(__file__)
        )
    )

    metrics_path = os.path.join(
        base_dir,
        "ml",
        "saved_model",
        "metrics.json"
    )

    if not os.path.exists(metrics_path):

        raise HTTPException(
            status_code=404,
            detail="Model metrics not found."
        )

    try:

        with open(
            metrics_path,
            "r",
            encoding="utf-8"
        ) as file:

            metrics = json.load(file)

        return metrics

    except json.JSONDecodeError:

        raise HTTPException(
            status_code=500,
            detail="Invalid model metrics JSON file."
        )

    except Exception as error:

        print("Metrics error:", error)

        raise HTTPException(
            status_code=500,
            detail="Unable to load model metrics."
        )
