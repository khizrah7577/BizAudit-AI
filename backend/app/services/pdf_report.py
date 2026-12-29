from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

INK, MUTED, PLUM = (colors.HexColor(c) for c in ("#2b2733", "#675f73", "#6246b8"))
CREAM, LAVENDER, LINE = (colors.HexColor(c) for c in ("#fbf6ee", "#ebe4fb", "#e4dccf"))
PRIORITY_COLORS = {"Critical": "#fbd3d6", "High": "#fde0cd", "Medium": "#fbeec2", "Low": "#d9e8fa"}
WIDTH = A4[0] - 108  # page minus margins and the frame's own padding

BODY = ParagraphStyle("body", fontName="Helvetica", fontSize=9.5, leading=14, textColor=INK)
SMALL = ParagraphStyle("small", parent=BODY, fontSize=8.5, leading=12, textColor=MUTED)
TITLE = ParagraphStyle("title", parent=BODY, fontName="Times-Bold", fontSize=26, leading=30)
H2 = ParagraphStyle("h2", parent=BODY, fontName="Times-Bold", fontSize=16, leading=20, spaceBefore=18, spaceAfter=8)
H3 = ParagraphStyle("h3", parent=BODY, fontName="Helvetica-Bold", fontSize=10.5)
BIG = ParagraphStyle("big", parent=BODY, fontName="Times-Bold", fontSize=22, leading=26, alignment=1)
CENTER = ParagraphStyle("center", parent=SMALL, alignment=1)


def _p(text, style=BODY):
    # Website text is untrusted: escape it so it cannot inject ReportLab markup.
    return Paragraph(escape(str(text)), style)


def _fmt(value, unit=""):
    return "Unavailable" if value is None else f"{value}{unit}"


def _table(rows, widths):
    t = Table([[_p(c, H3 if r == 0 else BODY) for c in row] for r, row in enumerate(rows)], colWidths=widths, hAlign="LEFT", repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, 0), LAVENDER), ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
                           ("VALIGN", (0, 0), (-1, -1), "TOP"), ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    return t


def _score_strip(scores):
    names = ("overall", "performance", "seo", "mobile", "accessibility", "security")
    t = Table([[_p("–" if scores.get(n) is None else scores[n], BIG) for n in names],
               [_p("SEO" if n == "seo" else n.capitalize(), CENTER) for n in names]], colWidths=[WIDTH / 6] * 6)
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), CREAM), ("BACKGROUND", (0, 0), (0, -1), LAVENDER),
                           ("TOPPADDING", (0, 0), (-1, 0), 12), ("BOTTOMPADDING", (0, 1), (-1, 1), 12)]))
    return t


def _issue(i):
    head = Table([[_p(i["title"], H3), _p(i["priority"], CENTER)]], colWidths=[WIDTH - 70, 70])
    head.setStyle(TableStyle([("BACKGROUND", (1, 0), (1, 0), colors.HexColor(PRIORITY_COLORS[i["priority"]])),
                              ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (0, 0), 0)]))
    return KeepTogether([head, _p(i["description"]), _p("Why it matters: " + i["why_it_matters"], SMALL),
                         _p("How to fix it: " + i["solution"]), Spacer(1, 12)])


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(48, 28, "BizAudit AI. Automated checks of one page.")
    canvas.drawRightString(A4[0] - 48, 28, f"Page {doc.page}")
    canvas.restoreState()


def build_pdf(audit: dict) -> bytes:
    a, s, perf, plan = audit["availability"], audit["scores"], audit["performance"], audit["recommendations"]
    story = [_p("Website audit", TITLE), Spacer(1, 6), _p(audit["url"]), _p(f"Created {str(audit['created_at'])[:16].replace('T', ' ')} UTC", SMALL),
             Spacer(1, 16), _score_strip(s), Spacer(1, 10), _p(plan["summary"])]
    if s["coverage"] < 100:
        story.append(_p(f"The overall score covers {s['coverage']}% of the scoring weight. A dash means the data was not available.", SMALL))

    if plan["phases"]:
        story.append(_p("Action plan", H2))
        for phase in plan["phases"]:
            story.append(_table([[phase["name"], "Effort"]] + [[f"{i['title']}: {i['solution']}", i["effort"]] for i in phase["items"]],
                                [WIDTH - 80, 80]))
            story.append(Spacer(1, 10))

    story += [_p("Measurements", H2),
              _table([["Availability", "Result"], ["Online", "Yes" if a["available"] else "No"], ["HTTP status", _fmt(a["status_code"])],
                      ["Response time", _fmt(a["response_time_ms"], " ms")]], [WIDTH / 2] * 2), Spacer(1, 12)]
    if perf["mobile"]["available"] or perf["desktop"]["available"]:
        story.append(_table([["Google Lighthouse", "Mobile", "Desktop"]] + [
                  [name, _fmt(perf["mobile"][key], unit), _fmt(perf["desktop"][key], unit)]
                  for name, key, unit in (("Performance score", "score", ""), ("Largest Contentful Paint", "lcp_ms", " ms"),
                                          ("Cumulative Layout Shift", "cls", ""), ("Interaction to Next Paint (real visitors)", "inp_ms", " ms"),
                                          ("First Contentful Paint", "fcp_ms", " ms"), ("Total Blocking Time", "tbt_ms", " ms"))],
                     [WIDTH / 2, WIDTH / 4, WIDTH / 4]))
    story += [_p(f"{k.capitalize()}: {perf[k]['error']}", SMALL) for k in ("mobile", "desktop") if perf[k]["error"]]

    story.append(_p(f"Findings ({len(audit['issues'])})", H2))
    story += [_issue(i) for i in audit["issues"]] or [_p("None of the checks that ran found a problem.")]
    if plan["strengths"]:
        story += [_p("What already works", H2), _p(", ".join(x["title"] for x in plan["strengths"]) + ".")]

    buffer = BytesIO()
    SimpleDocTemplate(buffer, pagesize=A4, title="BizAudit AI report", leftMargin=48, rightMargin=48, topMargin=48,
                      bottomMargin=54).build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buffer.getvalue()
