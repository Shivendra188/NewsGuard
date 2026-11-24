
import time
from urllib.parse import urlparse
from concurrent.futures import ThreadPoolExecutor

import requests
import torch
import trafilatura

from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification
)

# SVM prediction import
from ml.predict import predict_news


# =====================================
# 1. NLI MODEL CONFIGURATION
# =====================================

MODEL_NAME = "cross-encoder/nli-deberta-v3-small"

MAX_SOURCES_PER_CLAIM = 3
MAX_PASSAGES_PER_SOURCE = 2
MAX_WORDS_PER_PASSAGE = 150

NLI_BATCH_SIZE = 8
REQUEST_TIMEOUT = 8
CONFIDENCE_THRESHOLD = 0.80


# =====================================
# 2. LOAD NLI MODEL
# =====================================

print("Loading NewsGuard NLI model...")

tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)

nli_model = AutoModelForSequenceClassification.from_pretrained(
    MODEL_NAME
)

nli_model.eval()

device = torch.device(
    "cuda" if torch.cuda.is_available() else "cpu"
)

nli_model.to(device)

print("NLI model loaded!")
print("Device:", device)


# =====================================
# 3. IDENTIFY NLI LABELS
# =====================================

id2label = nli_model.config.id2label

label_map = {}

for index, label in id2label.items():

    name = str(label).lower()

    if "entail" in name:
        label_map["supported"] = int(index)

    elif "contrad" in name:
        label_map["contradicted"] = int(index)

    elif "neutral" in name:
        label_map["uncertain"] = int(index)


if len(label_map) != 3:
    raise RuntimeError(
        f"Unexpected NLI labels: {id2label}"
    )


# =====================================
# 4. SPLIT TEXT INTO PASSAGES
# =====================================

def split_into_passages(
    text,
    max_words=MAX_WORDS_PER_PASSAGE
):

    words = (text or "").split()

    passages = []

    for start in range(0, len(words), max_words):

        passage = " ".join(
            words[start:start + max_words]
        )

        if len(passage.split()) >= 15:
            passages.append(passage)

        if len(passages) >= MAX_PASSAGES_PER_SOURCE:
            break

    return passages


# =====================================
# 5. FETCH EVIDENCE SOURCE
# =====================================

def fetch_source_text(url):

    try:

        parsed = urlparse(url)

        if parsed.scheme not in ("http", "https"):
            return ""

        hostname = (parsed.hostname or "").lower()

        if (
            hostname in ("localhost", "127.0.0.1", "::1")
            or hostname.endswith(".localhost")
            or hostname.endswith(".local")
        ):
            return ""

        response = requests.get(
            url,
            timeout=REQUEST_TIMEOUT,
            headers={
                "User-Agent": "Mozilla/5.0 NewsGuard/1.0"
            },
            allow_redirects=True
        )

        response.raise_for_status()

        if len(response.content) > 3_000_000:
            return ""

        extracted_text = trafilatura.extract(
            response.text,
            include_comments=False,
            include_tables=False
        )

        return extracted_text or ""

    except Exception as error:

        print(
            f"Source download failed: {error}"
        )

        return ""


# =====================================
# 6. NLI CLASSIFICATION
# =====================================

def classify_passages(claim, passages):

    if not passages:
        return []

    predictions = []

    for start in range(
        0,
        len(passages),
        NLI_BATCH_SIZE
    ):

        batch = passages[
            start:start + NLI_BATCH_SIZE
        ]

        inputs = tokenizer(
            batch,
            [claim] * len(batch),
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=384
        )

        inputs = {
            key: value.to(device)
            for key, value in inputs.items()
        }

        with torch.inference_mode():

            outputs = nli_model(**inputs)

            probabilities = torch.softmax(
                outputs.logits,
                dim=1
            )

        for row in probabilities:

            scores = {
                name: float(row[index].item())
                for name, index in label_map.items()
            }

            predictions.append({

                "verdict": max(
                    scores,
                    key=scores.get
                ),

                "scores": {
                    key: round(value, 4)
                    for key, value in scores.items()
                }

            })

    return predictions


# =====================================
# 7. GET BEST NLI PREDICTION
# =====================================

def get_best_prediction(claim, passages):

    predictions = classify_passages(
        claim,
        passages
    )

    if not predictions:
        return None, None

    best_index = max(
        range(len(predictions)),

        key=lambda index: (
            predictions[index]["scores"]["supported"]
            +
            predictions[index]["scores"]["contradicted"]
        )
    )

    return (
        predictions[best_index],
        passages[best_index]
    )


# =====================================
# 8. VERIFY ONE CLAIM
# =====================================

def check_claim(claim, evidence_results):

    started = time.perf_counter()

    checked_sources = []

    selected_sources = (
        evidence_results or []
    )[:MAX_SOURCES_PER_CLAIM]

    urls = [
        source.get("url", "")
        for source in selected_sources
        if source.get("url")
    ]

    page_texts = {}

    with ThreadPoolExecutor(max_workers=3) as executor:

        futures = {
            url: executor.submit(
                fetch_source_text,
                url
            )
            for url in urls
        }

        for url, future in futures.items():

            try:

                page_texts[url] = future.result(
                    timeout=REQUEST_TIMEOUT + 2
                )

            except Exception:

                page_texts[url] = ""

    for source in selected_sources:

        url = source.get("url", "")

        page_text = page_texts.get(
            url,
            ""
        )

        if page_text:

            passages = split_into_passages(
                page_text
            )

            evidence_origin = "source_page"

        else:

            snippet = source.get(
                "snippet",
                ""
            )

            passages = (
                [snippet]
                if len(snippet.split()) >= 5
                else []
            )

            evidence_origin = "search_snippet"

        if not passages:
            continue

        best_result, best_passage = get_best_prediction(
            claim,
            passages
        )

        if best_result is None:
            continue

        checked_sources.append({

            "title": source.get("title", ""),

            "url": url,

            "source": source.get("source", ""),

            "evidence_origin": evidence_origin,

            "evidence_text": best_passage[:1200],

            "verdict": best_result["verdict"],

            "scores": best_result["scores"]

        })

    # Count high-confidence source results.
    supported_domains = {
        item["source"]
        for item in checked_sources

        if (
            item["verdict"] == "supported"
            and item["scores"]["supported"]
            >= CONFIDENCE_THRESHOLD
            and item["source"]
        )
    }

    contradicted_domains = {
        item["source"]
        for item in checked_sources

        if (
            item["verdict"] == "contradicted"
            and item["scores"]["contradicted"]
            >= CONFIDENCE_THRESHOLD
            and item["source"]
        )
    }

    if supported_domains and contradicted_domains:

        overall = "conflicting_evidence"

    elif len(supported_domains) >= 2:

        overall = "supported"

    elif len(contradicted_domains) >= 2:

        overall = "contradicted"

    else:

        overall = "uncertain"

    elapsed = time.perf_counter() - started

    print(
        f"NLI claim completed in {elapsed:.2f}s"
    )

    return {

        "claim": claim,

        "overall_assessment": overall,

        "sources_checked": len(checked_sources),

        "independent_supporting_sources": len(
            supported_domains
        ),

        "independent_contradicting_sources": len(
            contradicted_domains
        ),

        "evidence": checked_sources

    }


# =====================================
# 9. FACT-CHECK MULTIPLE CLAIMS
# =====================================

def fact_check_claims(claims, search_results):

    started = time.perf_counter()

    results = []

    selected_claims = (
        claims or []
    )[:5]

    for claim_item in selected_claims:

        claim = (
            claim_item.get("claim", "")
            if isinstance(claim_item, dict)
            else str(claim_item)
        )

        if not claim.strip():
            continue

        matching_result = next(

            (
                item
                for item in (search_results or [])

                if item.get("claim") == claim
            ),

            {}

        )

        evidence = matching_result.get(
            "evidence",
            []
        )

        results.append(
            check_claim(
                claim,
                evidence
            )
        )

    elapsed = time.perf_counter() - started

    print(
        f"Total NLI fact-checking time: {elapsed:.2f}s"
    )

    return {

        "total_claims": len(results),

        "results": results

    }


# =====================================
# 10. RUN SVM PREDICTION
# =====================================

def run_ml_prediction(article):

    print("Step 5: Running SVM prediction...")

    headline = article.get(
        "title",
        ""
    )

    article_text = article.get(
        "text",
        ""
    )

    if not article_text:
        article_text = article.get(
            "content",
            ""
        )

    result = predict_news(
        headline,
        article_text
    )

    print("MODEL:", result["model"])

    print(
        "SVM RESULT:",
        result["prediction"]
    )

    print(
        "SVM SCORE:",
        result["decision_score"]
    )

    return result
