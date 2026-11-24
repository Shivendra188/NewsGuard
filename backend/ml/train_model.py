
import os
import json
import re
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)

# =====================================
# 1. PATH CONFIGURATION
# =====================================

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FAKE_PATH = os.path.join(BASE_DIR, "dataset", "Fake.csv")
REAL_PATH = os.path.join(BASE_DIR, "dataset", "True.csv")

MODEL_DIR = os.path.join(BASE_DIR, "ml", "saved_model")

os.makedirs(MODEL_DIR, exist_ok=True)


# =====================================
# 2. TEXT CLEANING
# =====================================

def clean_text(text):

    text = str(text).lower()

    text = re.sub(r"http\S+|www\S+", "", text)

    text = re.sub(r"<.*?>", "", text)

    text = re.sub(r"[^a-zA-Z\s]", " ", text)

    text = re.sub(r"\s+", " ", text).strip()

    return text


# =====================================
# 3. LOAD DATASET
# =====================================

print("\nLoading datasets...")

fake_df = pd.read_csv(FAKE_PATH)
real_df = pd.read_csv(REAL_PATH)

fake_df["label"] = 0
real_df["label"] = 1

df = pd.concat(
    [fake_df, real_df],
    ignore_index=True
)

print("Total articles:", len(df))


# =====================================
# 4. DATA PREPROCESSING
# =====================================

print("\nCleaning dataset...")

df["title"] = df["title"].fillna("")
df["text"] = df["text"].fillna("")

df["content"] = (
    df["title"].astype(str)
    + " "
    + df["text"].astype(str)
)

df["content"] = df["content"].apply(clean_text)

df = df[df["content"].str.len() > 30]

df = df.drop_duplicates(subset=["content"])

df = df.reset_index(drop=True)

print("Articles after cleaning:", len(df))

print("\nLabel distribution:")
print(df["label"].value_counts())


# =====================================
# 5. FEATURES AND LABELS
# =====================================

X = df["content"]
y = df["label"]


# =====================================
# 6. TRAIN TEST SPLIT
# =====================================

print("\nSplitting dataset...")

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("Training samples:", len(X_train))
print("Testing samples:", len(X_test))


# =====================================
# 7. TF-IDF CONFIGURATION
# =====================================

def create_pipeline(classifier):

    return Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                max_features=50000,
                ngram_range=(1, 2),
                stop_words="english",
                min_df=2,
                max_df=0.95,
                sublinear_tf=True
            )
        ),
        (
            "classifier",
            classifier
        )
    ])


# =====================================
# 8. DEFINE MODELS
# =====================================

models = {
    "Logistic_Regression": LogisticRegression(
        max_iter=1000,
        C=1.0
    ),

    "SVM": LinearSVC(
        C=1.0,
        max_iter=3000,
        random_state=42
    )
}


# =====================================
# 9. TRAIN AND EVALUATE
# =====================================

results = {}

best_model = None
best_model_name = None
best_f1 = -1

for name, classifier in models.items():

    print("\n================================")
    print("Training:", name)
    print("================================")

    pipeline = create_pipeline(classifier)

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)

    precision = precision_score(
        y_test, predictions, zero_division=0
    )

    recall = recall_score(
        y_test, predictions, zero_division=0
    )

    f1 = f1_score(
        y_test, predictions, zero_division=0
    )

    scores = pipeline.decision_function(X_test)

    auc = roc_auc_score(y_test, scores)

    cm = confusion_matrix(y_test, predictions)

    print("\nAccuracy:", round(accuracy * 100, 2), "%")
    print("Precision:", round(precision * 100, 2), "%")
    print("Recall:", round(recall * 100, 2), "%")
    print("F1 Score:", round(f1 * 100, 2), "%")
    print("ROC-AUC:", round(auc, 4))

    print("\nClassification Report:")
    print(
        classification_report(
            y_test,
            predictions,
            target_names=["Fake", "Real"],
            zero_division=0
        )
    )

    print("Confusion Matrix:")
    print(cm)

    results[name] = {
        "accuracy": float(accuracy),
        "precision": float(precision),
        "recall": float(recall),
        "f1_score": float(f1),
        "roc_auc": float(auc),
        "confusion_matrix": cm.tolist()
    }

    # Save individual model
    model_path = os.path.join(
        MODEL_DIR,
        f"{name.lower()}.pkl"
    )

    joblib.dump(pipeline, model_path)

    print("\nSaved:", model_path)

    if f1 > best_f1:
        best_f1 = f1
        best_model = pipeline
        best_model_name = name


# =====================================
# 10. SAVE BEST MODEL
# =====================================

best_path = os.path.join(
    MODEL_DIR,
    "best_model.pkl"
)

joblib.dump(best_model, best_path)

print("\n================================")
print("BEST MODEL:", best_model_name)
print("BEST F1:", round(best_f1 * 100, 2), "%")
print("================================")


# =====================================
# 11. SAVE METRICS
# =====================================

metrics_path = os.path.join(
    MODEL_DIR,
    "metrics.json"
)

with open(metrics_path, "w") as f:
    json.dump(
        {
            "best_model": best_model_name,
            "models": results
        },
        f,
        indent=4
    )

print("\nMetrics saved:", metrics_path)

print("\nMODEL TRAINING COMPLETED SUCCESSFULLY!")
