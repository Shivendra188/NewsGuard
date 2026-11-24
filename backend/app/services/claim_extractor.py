
import spacy
import re

# Load English NLP model
nlp = spacy.load("en_core_web_sm")


# =====================================
# CLAIM EXTRACTION
# =====================================

def extract_claims(article_text, max_claims=10):

    if not article_text or len(article_text.strip()) < 30:
        raise ValueError("Article text is too short.")

    doc = nlp(article_text)

    claims = []

    # Words that usually indicate website navigation
    ignored_phrases = [
        "read more",
        "subscribe now",
        "sign up",
        "click here",
        "advertisement",
        "privacy policy",
        "terms and conditions"
    ]

    for sentence in doc.sents:

        text = sentence.text.strip()

        lower_text = text.lower()

        words = text.split()

        # Ignore very short or extremely long sentences
        if len(words) < 8 or len(words) > 60:
            continue

        # Ignore navigation and advertisements
        if any(phrase in lower_text for phrase in ignored_phrases):
            continue

        # Require at least one verb
        has_verb = any(
            token.pos_ in ["VERB", "AUX"]
            for token in sentence
        )

        if not has_verb:
            continue

        # Extract named entities
        entities = [
            {
                "text": ent.text,
                "label": ent.label_
            }
            for ent in sentence.ents
        ]

        # Extract numerical information
        numbers = re.findall(
            r"\b\d+(?:[.,]\d+)?%?\b",
            text
        )

        # Calculate a heuristic priority score.
        # This ranks candidate sentences; it does NOT
        # determine whether a statement is true.

        score = 0

        if entities:
            score += 2

        if numbers:
            score += 2

        if len(words) >= 12:
            score += 1

        if any(
            token.pos_ == "VERB"
            for token in sentence
        ):
            score += 1

        claims.append({
            "claim": text,
            "entities": entities,
            "numbers": numbers,
            "priority_score": score
        })

    # Remove duplicate sentences
    unique_claims = []
    seen = set()

    for item in claims:

        key = item["claim"].lower()

        if key not in seen:
            seen.add(key)
            unique_claims.append(item)

    # Rank candidates by priority
    unique_claims.sort(
        key=lambda x: x["priority_score"],
        reverse=True
    )

    selected_claims = unique_claims[:max_claims]

    return {
        "total_candidates": len(unique_claims),
        "claims_count": len(selected_claims),
        "claims": selected_claims
    }
