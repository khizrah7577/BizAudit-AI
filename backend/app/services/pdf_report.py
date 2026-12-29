from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

VIOLET = colors.HexColor("#6d28d9")


def _p(text, style):
    # Website and AI text is untrusted: escape it so it cannot inject ReportLab markup.
    return Paragraph(escape(str(text)), style)


def _fmt(value, unit=""):
    return "Unavailable" if value is None else f"{value}{unit}"


def build_pdf(audit: dict) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title="BizAudit AI report")
    styles = getSampleStyleSheet()
    h1, h2, h3, body = styles["Title"], styles["Heading2"], styles["Heading3"], styles["BodyText"]

    def table(rows):
        t = Table([[_p(c, body) for c in row] for row in rows], hAlign="LEFT", colWidths=[190] + [130] * (len(rows[0]) - 1))
        t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.4, colors.lightgrey),
                               ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ede9fe"))]))
        return t

    a, s, perf = audit["availability"], audit["scores"], audit["performance"]
    story = [_p("BizAudit AI Website Audit", h1), _p(audit["url"], body), _p(f"Created {audit['created_at']}", body),
             Spacer(1, 12),
             table([["Measure", "Result"], ["Available", "Yes" if a["available"] else "No"],
                    ["HTTP status", _fmt(a["status_code"])], ["Response time", _fmt(a["response_time_ms"], " ms")],
                    ["SEO score (BizAudit)", _fmt(s["seo"])], ["Mobile score (BizAudit)", _fmt(s["mobile"])]]),
             Spacer(1, 12), _p("Google PageSpeed", h2),
             table([["Metric", "Mobile", "Desktop"]] + [
                 [name, _fmt(perf["mobile"][key], unit), _fmt(perf["desktop"][key], unit)]
                 for name, key, unit in (("Score", "score", ""), ("LCP", "lcp_ms", " ms"), ("CLS", "cls", ""),
                                         ("INP (field)", "inp_ms", " ms"), ("FCP", "fcp_ms", " ms"), ("TBT", "tbt_ms", " ms"))])]
    for strategy in ("mobile", "desktop"):
        if perf[strategy]["error"]:
            story.append(_p(f"{strategy.capitalize()}: {perf[strategy]['error']}", body))

    story.append(_p(f"Detected issues ({len(audit['issues'])})", h2))
    for i in audit["issues"]:
        story += [_p(f"[{i['priority']}] {i['title']}", h3), _p(i["description"], body),
                  _p("Why it matters: " + i["why_it_matters"], body), _p("Solution: " + i["solution"], body)]

    ai = audit.get("ai") or {}
    story.append(_p("AI recommendations", h2))
    if not ai.get("available"):
        story.append(_p("Unavailable: " + (ai.get("error") or "not generated"), body))
    else:
        story.append(_p(ai["summary"], body))
        for key in ("main_problems", "seo_suggestions", "performance_suggestions", "mobile_suggestions",
                    "business_recommendations", "next_steps"):
            story.append(_p(key.replace("_", " ").capitalize(), h3))
            story += [_p(f"[{x['priority']}] {x['text']}", body) for x in ai[key]]
    doc.build(story)
    return buffer.getvalue()
