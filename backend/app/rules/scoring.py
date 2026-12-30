"""Scoring. Keep this file and docs/SCORING.md in step."""
from .base import WEIGHTS, Facts

OVERALL_WEIGHTS = {"performance": 25, "seo": 20, "mobile": 15, "accessibility": 15, "security": 15, "business": 5, "content": 5}
MIN_COVERAGE = 0.5  # below this share of evaluated weight a score is not published
CRITICAL_CAP = 40  # a category with a critical failure cannot score higher
GRADES = ((90, "Excellent"), (75, "Good"), (50, "Needs work"), (0, "Poor"))


def category_score(results: list) -> int | None:
    """Share of rule weight earned. Rules without data count against coverage, not against the site."""
    applicable = [(r, o) for r, o in results if o.status != "not_applicable"]
    evaluated = [(r, o) for r, o in applicable if o.status != "no_data"]
    total, known = sum(r.weight for r, _ in applicable), sum(r.weight for r, _ in evaluated)
    if not known or known / total < MIN_COVERAGE:
        return None
    earned = sum(r.weight * (1 if o.status == "passed" else o.credit) for r, o in evaluated)
    score = round(100 * earned / known)
    if any(o.status == "failed" and (o.priority or r.priority) == "Critical" for r, o in evaluated):
        score = min(score, CRITICAL_CAP)
    return score


def grade(score: int | None) -> str | None:
    return None if score is None else next(name for limit, name in GRADES if score >= limit)


def calculate(facts: Facts, results: list) -> dict:
    mobile, desktop = facts.performance["mobile"], facts.performance["desktop"]
    scores = {"performance": mobile["score"], "desktop_performance": desktop["score"],
              "seo": None, "mobile": None, "accessibility": None, "security": None, "business": None, "content": None}
    sources = {"performance": "Google Lighthouse"}
    if facts.availability["available"]:
        for name in ("seo", "mobile", "accessibility", "security", "business", "content"):
            scores[name] = category_score([(r, o) for r, o in results if r.category == name])
            sources[name] = "BizAudit rules"
        if mobile["accessibility_score"] is not None:
            scores["accessibility"] = mobile["accessibility_score"]
            sources["accessibility"] = "Google Lighthouse"
    known = {k: w for k, w in OVERALL_WEIGHTS.items() if scores[k] is not None}
    coverage = sum(known.values())
    overall = None
    if coverage >= MIN_COVERAGE * 100:
        overall = round(sum(scores[k] * w for k, w in known.items()) / coverage)
    return {**scores, "overall": overall, "grade": grade(overall), "coverage": coverage,
            "sources": {k: v for k, v in sources.items() if scores[k] is not None}}


__all__ = ["CRITICAL_CAP", "GRADES", "MIN_COVERAGE", "OVERALL_WEIGHTS", "WEIGHTS", "calculate", "category_score", "grade"]
