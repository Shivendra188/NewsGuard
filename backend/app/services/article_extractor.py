
import re
import requests
import trafilatura

from urllib.parse import urlparse


# =====================================
# CONFIGURATION
# =====================================

REQUEST_TIMEOUT = 20
MAX_RESPONSE_SIZE = 5_000_000

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/130.0.0.0 Safari/537.36"
    ),
    "Accept": (
        "text/html,application/xhtml+xml,"
        "application/xml;q=0.9,*/*;q=0.8"
    ),
    "Accept-Language": "en-US,en;q=0.9",
    "Connection": "keep-alive"
}


# =====================================
# URL VALIDATION
# =====================================

def validate_url(url):

    parsed = urlparse(url)

    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only HTTP and HTTPS URLs are allowed.")

    if not parsed.hostname:
        raise ValueError("Invalid article URL.")

    hostname = parsed.hostname.lower()

    if (
        hostname == "localhost"
        or hostname.endswith(".localhost")
        or hostname.endswith(".local")
    ):
        raise ValueError("Local URLs are not allowed.")

    return parsed


# =====================================
# DOWNLOAD ARTICLE
# =====================================

def download_article(url):

    validate_url(url)

    session = requests.Session()
    session.headers.update(HEADERS)

    response = session.get(
        url,
        timeout=REQUEST_TIMEOUT,
        allow_redirects=True
    )

    response.raise_for_status()

    # Validate final redirect URL
    validate_url(response.url)

    if len(response.content) > MAX_RESPONSE_SIZE:
        raise ValueError("Article webpage is too large.")

    content_type = response.headers.get(
        "Content-Type", ""
    ).lower()

    if "html" not in content_type:
        raise ValueError("URL does not contain an HTML webpage.")

    return response


# =====================================
# EXTRACT ARTICLE TEXT
# =====================================

def extract_article(url):

    try:

        print("Downloading article:", url)

        response = download_article(url)

        html = response.text

        downloaded_url = response.url

        extracted = trafilatura.extract(
            html,
            url=downloaded_url,
            include_comments=False,
            include_tables=False,
            favor_precision=True
        )

        if not extracted or len(extracted.strip()) < 100:

            return {
                "success": False,
                "error": (
                    "The website was downloaded, "
                    "but article text could not be extracted. "
                    "Try another article URL."
                )
            }

        metadata = trafilatura.extract_metadata(html)

        title = (
            metadata.title
            if metadata and metadata.title
            else "Untitled Article"
        )

        author = (
            metadata.author
            if metadata and metadata.author
            else "Unknown"
        )

        source = urlparse(downloaded_url).netloc

        word_count = len(extracted.split())

        return {

            "success": True,

            "url": downloaded_url,

            "title": title,

            "text": extracted,

            "word_count": word_count,

            "source": source,

            "author": author

        }

    except requests.exceptions.Timeout:

        return {
            "success": False,
            "error": "The news website took too long to respond."
        }

    except requests.exceptions.SSLError:

        return {
            "success": False,
            "error": (
                "SSL connection failed. "
                "The news website could not establish a secure connection."
            )
        }

    except requests.exceptions.RequestException as error:

        print("Download error:", error)

        return {
            "success": False,
            "error": (
                "Unable to download webpage. "
                "The website may be blocking automated requests."
            )
        }

    except Exception as error:

        print("Article extraction error:", error)

        return {
            "success": False,
            "error": "Article extraction failed."
        }
