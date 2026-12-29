from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule
from .seo import html_rule


@rule("no-https", "security", "Page is not served over HTTPS", ok="Page is served over HTTPS", priority="Critical",
      why="Browsers mark plain HTTP pages as “Not secure”, and data sent to them can be read in transit.",
      fix="Install a TLS certificate (Let's Encrypt is free) and redirect all HTTP traffic to HTTPS.", effort="Moderate")
def https(f: Facts):
    return PASSED if f.availability["https"] else failed("The final address uses plain HTTP.")


@html_rule("mixed-content", "security", "Insecure resources on a secure page", ok="No insecure resources in the HTML",
           priority="High", why="Browsers block or warn about resources loaded over plain HTTP, which can break the page.",
           fix="Change http:// resource addresses to https://.")
def mixed_content(s):
    n = s["insecure_resources"]
    if n is None:
        return NOT_APPLICABLE
    return failed(f"{n} resources are loaded over plain HTTP.") if n else PASSED


def _header(key, name, priority, why, fix, accepts=None, effort="Quick"):
    def check(f: Facts):
        headers = f.site["headers"]
        if headers is None:
            return NO_DATA
        if name == "strict-transport-security" and not f.availability["https"]:
            return NOT_APPLICABLE
        present = bool(headers.get(name)) or bool(accepts and accepts(headers))
        return PASSED if present else failed(f"The response has no {name} header.")
    rule(key, "security", f"Missing {name} header", ok=f"{name} header is set", priority=priority, why=why, fix=fix, effort=effort)(check)


_header("no-hsts", "strict-transport-security", "Medium",
        "Without it, a visitor's first request can be downgraded to plain HTTP.",
        "Send Strict-Transport-Security: max-age=31536000 once HTTPS works everywhere.")
_header("no-csp", "content-security-policy", "Medium",
        "A content security policy limits the damage if someone manages to inject a script.",
        "Start with Content-Security-Policy-Report-Only, fix what it reports, then enforce it.", effort="Involved")
_header("no-nosniff", "x-content-type-options", "Low",
        "Browsers may guess a file's type and run something that was not meant to be a script.",
        "Send X-Content-Type-Options: nosniff.")
_header("no-frame-protection", "x-frame-options", "Low",
        "Other sites can place your page in a hidden frame and trick visitors into clicking.",
        "Send X-Frame-Options: SAMEORIGIN, or use frame-ancestors in your content security policy.",
        accepts=lambda h: "frame-ancestors" in (h.get("content-security-policy") or ""))
_header("no-referrer-policy", "referrer-policy", "Low",
        "Full page addresses may be shared with other sites when visitors follow links.",
        "Send Referrer-Policy: strict-origin-when-cross-origin.")
