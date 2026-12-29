from .base import NO_DATA, PASSED, Facts, failed, rule


@rule("unavailable", "availability", "Website is not available", ok="Website is online", priority="Critical",
      why="Visitors and search engines cannot use a page that does not load.",
      fix="Check DNS, hosting, the TLS certificate and the server logs, then run the audit again.", effort="Involved")
def is_available(f: Facts):
    a = f.availability
    if a["available"]:
        return PASSED
    return failed(a["error"] or f"The server answered with HTTP {a['status_code']}.")


@rule("slow-response", "availability", "Slow server response", ok="Server responds quickly", priority="Medium",
      why="A slow first response delays everything that follows, whatever the page contains.",
      fix="Add page caching or a CDN, and review slow database queries or server-side processing.", effort="Moderate")
def response_time(f: Facts):
    ms = f.availability["response_time_ms"]
    if ms is None:
        return NO_DATA
    if ms <= 800:
        return PASSED
    evidence = f"The first response took {ms} ms when measured from our server. Under 800 ms is good."
    return failed(evidence, "High") if ms > 2500 else failed(evidence, credit=0.5 if ms <= 1500 else 0)


@rule("redirect-chain", "availability", "Redirect chain", ok="No redirect chain", priority="Low",
      why="Every extra redirect adds a round trip before anything is shown.",
      fix="Redirect straight to the final address in one step.")
def redirect_chain(f: Facts):
    count = len(f.availability["redirects"])
    return PASSED if count <= 1 else failed(f"{count} redirects happen before the page loads.")
