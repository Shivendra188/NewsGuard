
import os
import re
import joblib


# =====================================
# 1. LOAD TRAINED MODEL
# =====================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

MODEL_PATH = os.path.join(
    BASE_DIR,
    "saved_model",
    "best_model.pkl"
)

if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(
        f"Trained model not found: {MODEL_PATH}"
    )

model = joblib.load(MODEL_PATH)

print("NewsGuard SVM model loaded successfully!")
print("Model classes:", model.classes_)


# =====================================
# 2. TEXT PREPROCESSING
# =====================================

def clean_text(text):

    text = str(text or "").lower()

    text = re.sub(r"http\S+|www\S+", "", text)

    text = re.sub(r"<.*?>", "", text)

    text = re.sub(r"[^a-zA-Z\s]", " ", text)

    text = re.sub(r"\s+", " ", text).strip()

    return text


# =====================================
# 3. NEWS PREDICTION
# =====================================

def predict_news(headline, article):

    combined_text = f"{headline or ''} {article or ''}"

    cleaned_text = clean_text(combined_text)

    if len(cleaned_text) < 30:
        raise ValueError(
            "Please provide a longer news article."
        )

    # Check that preprocessing is available
    if not cleaned_text:
        raise ValueError("Article text is empty after cleaning.")

    prediction = int(
        model.predict([cleaned_text])[0]
    )

    decision_score = float(
        model.decision_function([cleaned_text])[0]
    )

    print("\n========== SVM DEBUG ==========")
    print("MODEL CLASSES:", model.classes_)
    print("PREDICTED LABEL:", prediction)
    print("DECISION SCORE:", decision_score)
    print("TEXT LENGTH:", len(cleaned_text))
    print("===============================\n")

    # IMPORTANT:
    # This mapping assumes your training labels are:
    # 0 = Fake
    # 1 = Real

    if prediction == 0:
        result = "POTENTIALLY FALSE"

    elif prediction == 1:
        result = "LIKELY REAL"

    else:
        result = "UNKNOWN"

    return {
        "prediction": result,
        "label": prediction,
        "model": "SVM",
        "decision_score": round(decision_score, 4),
        "note": (
            "This is a text-classification prediction, "
            "not independent factual verification."
        )
    }
