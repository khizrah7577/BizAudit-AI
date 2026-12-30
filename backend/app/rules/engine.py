"""Runs every registered rule against the collected facts."""
from . import accessibility, availability, business, content, mobile, performance, security, seo  # noqa: F401  (registers the rules)
from . import plan, scoring
from .base import PRIORITIES, REGISTRY, Facts


def evaluate(facts: Facts) -> dict:
    """Returns {"issues", "scores", "recommendations", "checks", "results"} for one audit."""
    # Nothing about a page can be judged when it did not load.
    rules = REGISTRY.values() if facts.availability["available"] else [REGISTRY["unavailable"]]
    results = [(r, r.check(facts)) for r in rules]
    issues = [{"category": r.category, "key": r.key, "title": r.title, "description": o.evidence,
               "why_it_matters": r.why, "priority": o.priority or r.priority, "solution": r.fix, "effort": r.effort}
              for r, o in results if o.status == "failed"]
    weight = {r.key: r.weight for r, _ in results}
    issues.sort(key=lambda i: (PRIORITIES.index(i["priority"]), -weight[i["key"]]))
    passed = [{"key": r.key, "title": r.passed_title, "category": r.category} for r, o in results if o.status == "passed"]
    scores = scoring.calculate(facts, results)
    return {"issues": issues, "scores": scores,
            "recommendations": plan.build(issues, passed, scores, facts.availability["available"]),
            "checks": {"passed": len(passed), "failed": len(issues),
                       "no_data": sum(1 for _, o in results if o.status == "no_data")},
            # Every check that applies to this page, so the interface can show what was looked at.
            "results": [{"key": r.key, "category": r.category, "status": o.status,
                         "title": r.title if o.status == "failed" else r.passed_title,
                         **({"reason": o.evidence} if o.status == "no_data" and o.evidence else {})}
                        for r, o in results if o.status != "not_applicable"]}
