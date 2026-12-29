"""Turns findings into an ordered action plan. Every sentence is built from actual findings."""

_EFFORT = {"Quick": 0, "Moderate": 1, "Involved": 2}


def _phase(issue: dict) -> str:
    if issue["priority"] in ("Critical", "High"):
        return "Fix first"
    return "Quick wins" if issue["effort"] == "Quick" else "Plan next"


PHASES = (("Fix first", "The problems most likely to cost you visitors or search visibility."),
          ("Quick wins", "Small changes that take little time."),
          ("Plan next", "Useful improvements that need more work."))


def summary(issues: list, scores: dict, available: bool) -> str:
    if not available:
        return "The website could not be loaded, so only its availability was checked. Get it online first, then run the audit again."
    urgent = sum(1 for i in issues if i["priority"] in ("Critical", "High"))
    if not issues:
        text = "None of the checks that ran found a problem."
    else:
        text = f"The audit found {len(issues)} {'issue' if len(issues) == 1 else 'issues'}, {urgent or 'none'} of them critical or high priority."
        text += f" Start with “{issues[0]['title']}”."
    if scores["coverage"] < 100:
        text += " Some measurements were unavailable and are left out of the overall score."
    return text


def build(issues: list, passed: list, scores: dict, available: bool) -> dict:
    fields = ("key", "title", "solution", "priority", "category", "effort")
    phases = []
    for name, note in PHASES:
        items = [i for i in issues if _phase(i) == name]
        if name != "Fix first":
            items.sort(key=lambda i: _EFFORT[i["effort"]])
        if items:
            phases.append({"name": name, "note": note, "items": [{k: i[k] for k in fields} for i in items]})
    return {"summary": summary(issues, scores, available), "phases": phases, "strengths": passed}
