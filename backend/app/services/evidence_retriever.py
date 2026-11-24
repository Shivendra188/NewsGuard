
import time
from urllib.parse import urlparse

from ddgs import DDGS

MAX_CLAIMS = 5
DEFAULT_MAX_RESULTS = 3
DEFAULT_RETRIES = 1


def search_evidence(
    claim,
    max_results=DEFAULT_MAX_RESULTS,
    retries=DEFAULT_RETRIES
):
    if not claim or len(claim.strip()) < 10:
        return {
            "claim": claim,
            "total_results": 0,
            "evidence": [],
            "error": "Claim is too short."
        }

    evidence = []
    last_error = None

    for attempt in range(retries + 1):
        try:
            print(f"\nSearching: {claim}")

            # Limit the search request to three results.
            with DDGS(timeout=8) as ddgs:
                results = list(
                    ddgs.text(
                        claim,
                        max_results=max_results
                    )
                )

            for item in results:
                title = item.get("title", "")
                url = item.get("href", "")
                snippet = item.get("body", "")

                if not title or not url:
                    continue

                parsed = urlparse(url)

                if parsed.scheme not in ("http", "https"):
                    continue

                hostname = (parsed.hostname or "").lower()

                if (
                    hostname in ("localhost", "127.0.0.1", "::1")
                    or hostname.endswith(".localhost")
                    or hostname.endswith(".local")
                ):
                    continue

                evidence.append({
                    "title": title,
                    "url": url,
                    "snippet": snippet,
                    "source": hostname,
                    "evidence_type": "unverified_search_result"
                })

            # Remove duplicate URLs.
            unique_evidence = []
            seen_urls = set()

            for item in evidence:
                if item["url"] not in seen_urls:
                    seen_urls.add(item["url"])
                    unique_evidence.append(item)

            print(f"Found {len(unique_evidence)} search results.")

            return {
                "claim": claim,
                "total_results": len(unique_evidence),
                "evidence": unique_evidence
            }

        except Exception as error:
            last_error = str(error)

            print(
                f"Search attempt {attempt + 1} failed: {error}"
            )

            if attempt < retries:
                time.sleep(1)

    return {
        "claim": claim,
        "total_results": 0,
        "evidence": [],
        "error": last_error or "Search unavailable"
    }


def search_multiple_claims(
    claims,
    max_results=DEFAULT_MAX_RESULTS
):
    started = time.perf_counter()
    all_results = []

    # Limit the number of claims searched.
    selected_claims = (claims or [])[:MAX_CLAIMS]

    for item in selected_claims:
        if isinstance(item, dict):
            claim_text = item.get("claim", "")
        else:
            claim_text = str(item)

        if not claim_text:
            continue

        result = search_evidence(
            claim_text,
            max_results=max_results,
            retries=DEFAULT_RETRIES
        )

        all_results.append(result)

    elapsed = time.perf_counter() - started
    total_evidence = sum(
        item["total_results"]
        for item in all_results
    )

    print(
        f"Evidence retrieval completed in {elapsed:.2f}s. "
        f"Claims: {len(all_results)}, evidence results: {total_evidence}"
    )

    return {
        "total_claims": len(all_results),
        "total_evidence": total_evidence,
        "results": all_results
    }
