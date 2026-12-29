from ..security.ssrf import FetchResult


def availability_report(result: FetchResult) -> dict:
    return {
        "available": 200 <= result.status_code < 400,
        "status_code": result.status_code,
        "response_time_ms": result.response_time_ms,
        "final_url": result.final_url,
        "redirects": result.redirects,
        "https": result.final_url.startswith("https://"),
        "error": None,
    }


def unavailable_report(url: str, message: str) -> dict:
    return {"available": False, "status_code": None, "response_time_ms": None, "final_url": url,
            "redirects": [], "https": url.startswith("https://"), "error": message}
