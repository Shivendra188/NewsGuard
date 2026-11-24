
from app.services.evidence_retriever import (
    search_evidence,
    search_multiple_claims
)


# =====================================
# TEST 1: SINGLE CLAIM
# =====================================

claim = (
    "NASA announced the discovery "
    "of a new planet in 2025"
)

print("\n========== SINGLE CLAIM SEARCH ==========")

result = search_evidence(claim, max_results=5)

print("Claim:", result["claim"])

print("Results:", result["total_results"])

for index, item in enumerate(
    result["evidence"], start=1
):

    print(f"\nSOURCE {index}")

    print("Title:", item["title"])

    print("Website:", item["source"])

    print("URL:", item["url"])

    print("Snippet:", item["snippet"])

    print("Type:", item["evidence_type"])


# =====================================
# TEST 2: MULTIPLE CLAIMS
# =====================================

claims = [
    "NASA discovered a new planet in 2025",
    "Earth is approximately 150 million kilometers from the Sun"
]

print("\n========== MULTIPLE CLAIM SEARCH ==========")

multiple_results = search_multiple_claims(
    claims,
    max_results=3
)

print("Total claims:", multiple_results["total_claims"])

for item in multiple_results["results"]:

    print("\nClaim:", item["claim"])

    print("Evidence found:", item["total_results"])

print("\n========== TEST COMPLETED ==========")
