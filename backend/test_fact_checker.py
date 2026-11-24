
from app.services.claim_extractor import extract_claims

from app.services.evidence_retriever import (
    search_multiple_claims
)

from app.services.fact_checker import fact_check_claims


# =====================================
# SAMPLE ARTICLE
# =====================================

article = """
NASA announced that its scientists discovered
a new planet outside our solar system in 2025.

The research team published its findings in a
scientific journal after several months of observation.

The planet is approximately 120 light years away
from Earth.
"""


# =====================================
# STEP 1: EXTRACT CLAIMS
# =====================================

print("\n========== CLAIM EXTRACTION ==========")

extracted = extract_claims(
    article,
    max_claims=3
)

claims = extracted["claims"]

for item in claims:
    print("\nClaim:", item["claim"])


# =====================================
# STEP 2: SEARCH EVIDENCE
# =====================================

print("\n========== EVIDENCE RETRIEVAL ==========")

search_result = search_multiple_claims(
    claims,
    max_results=3
)

print(
    "Total claims searched:",
    search_result["total_claims"]
)

print(
    "Total evidence found:",
    search_result["total_evidence"]
)


# =====================================
# STEP 3: FACT CHECK
# =====================================

print("\n========== FACT CHECKING ==========")

result = fact_check_claims(
    claims,
    search_result["results"]
)


# =====================================
# STEP 4: DISPLAY RESULTS
# =====================================

for item in result["results"]:

    print("\n----------------------------------")

    print("CLAIM:", item["claim"])

    print(
        "ASSESSMENT:",
        item["overall_assessment"].upper()
    )

    print(
        "Sources checked:",
        item["sources_checked"]
    )

    for source in item["evidence"]:

        print("\nSource:", source["source"])

        print("Title:", source["title"])

        print("Verdict:", source["verdict"])

        print("Scores:", source["scores"])

        print("URL:", source["url"])


print("\n========== FACT CHECK COMPLETED ==========")
