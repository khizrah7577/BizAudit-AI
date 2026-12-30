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


@rule("no-https-redirect", "security", "HTTP visitors are not sent to HTTPS", ok="HTTP is redirected to HTTPS", priority="High",
      why="Anyone who types the address without https:// stays on an unencrypted connection.",
      fix="Redirect every http:// address to https:// with a 301 on your server or CDN.")
def https_redirect(f: Facts):
    if not f.availability["https"]:
        return NOT_APPLICABLE  # no-https already covers this
    ok = f.site.get("http_redirects")
    return NO_DATA if ok is None else PASSED if ok else failed("The http:// address answers without switching to HTTPS.")


@rule("certificate-expiry", "security", "Certificate expires soon", ok="Certificate is valid", priority="High",
      why="Once it expires, browsers show a full-page warning instead of your site.",
      fix="Renew the certificate and turn on automatic renewal.")
def certificate(f: Facts):
    if not f.availability["https"]:
        return NOT_APPLICABLE
    tls = f.site.get("tls")
    if not tls:
        return NO_DATA
    days = tls["days_left"]
    return PASSED if days > 14 else failed(f"It expires in {days} {'day' if days == 1 else 'days'}.", "Critical" if days <= 3 else None)


def _cookies(flag, wanted):
    def check(f: Facts):
        cookies = f.site.get("cookies")
        if cookies is None:
            return NO_DATA
        cookies = [c for c in cookies if wanted(c)]
        if not cookies:
            return NOT_APPLICABLE
        bad = [c["name"] for c in cookies if not c[flag]]
        return failed(f"{len(bad)} of {len(cookies)}: {', '.join(bad[:4])}.") if bad else PASSED
    return check


rule("cookie-secure", "security", "Cookies can travel unencrypted", ok="Cookies are sent over HTTPS only", priority="Medium",
     why="Without the Secure flag, a cookie can be sent over plain HTTP and read by others on the network.",
     fix="Add the Secure attribute to these cookies.")(_cookies("secure", lambda c: True))
rule("cookie-httponly", "security", "Login cookies are readable by scripts", ok="Login cookies are hidden from scripts", priority="Medium",
     why="If someone manages to inject a script, it could steal the visitor’s session.",
     fix="Add the HttpOnly attribute to session and login cookies.")(_cookies("http_only", lambda c: c["session_like"]))
rule("cookie-samesite", "security", "Cookies have no SameSite setting", ok="Cookies have a SameSite setting", priority="Low",
     why="SameSite limits when other websites can make a visitor’s browser send your cookies.",
     fix="Add SameSite=Lax, or Strict where possible.")(_cookies("same_site", lambda c: True))


@html_rule("many-script-hosts", "security", "Scripts from many other sites", ok="Few outside sites supply scripts", priority="Low",
           why="Every outside script can read and change your page, so each one has to be trusted.",
           fix="Remove tags and widgets you no longer use, and host small libraries yourself.", effort="Moderate")
def script_hosts(s):
    hosts = s.get("script_hosts") or []
    return PASSED if len(hosts) <= 6 else failed(f"Scripts load from {len(hosts)} other sites, including {', '.join(hosts[:3])}.")
