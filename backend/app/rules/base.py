"""Building blocks for audit rules.

A rule is a small pure function that looks at collected facts and returns an Outcome. The advice
(why it matters, how to fix it) lives with the rule, never in an API endpoint. To add a rule, write
a function in one of the modules in this package and decorate it with @rule.
"""
from collections.abc import Callable
from dataclasses import dataclass

PRIORITIES = ("Critical", "High", "Medium", "Low")
# How much a rule counts towards its category score. Documented in docs/SCORING.md.
WEIGHTS = {"Critical": 10, "High": 6, "Medium": 3, "Low": 1}
CATEGORIES = ("availability", "performance", "seo", "mobile", "accessibility", "security", "business", "content")


@dataclass(frozen=True)
class Facts:
    """Everything the scanners collected. None always means "not collected", never "zero"."""
    availability: dict
    seo: dict | None
    performance: dict
    site: dict
    content: dict | None = None
    business: dict | None = None
    links: dict | None = None
    lab: dict | None = None  # what our own browser saw: layout, axe, resources

    @property
    def mobile(self) -> dict:
        return self.performance["mobile"]


@dataclass(frozen=True)
class Outcome:
    status: str  # passed | failed | no_data | not_applicable
    evidence: str = ""
    priority: str | None = None  # overrides the rule's default priority
    credit: float = 0.0  # share of the weight still earned by a partial failure


PASSED = Outcome("passed")
NO_DATA = Outcome("no_data")  # the fact could not be collected
NOT_APPLICABLE = Outcome("not_applicable")  # the check makes no sense for this page


def no_data(reason: str) -> Outcome:
    """Could not be collected, with the reason to show."""
    return Outcome("no_data", reason)


def failed(evidence: str, priority: str | None = None, credit: float = 0.0) -> Outcome:
    return Outcome("failed", evidence, priority, credit)


@dataclass(frozen=True)
class Rule:
    key: str
    category: str
    title: str  # shown when the rule fails
    passed_title: str  # shown when the rule passes
    priority: str
    why: str
    fix: str
    effort: str  # Quick | Moderate | Involved
    check: Callable[[Facts], Outcome]

    @property
    def weight(self) -> int:
        return WEIGHTS[self.priority]


REGISTRY: dict[str, Rule] = {}


def register(new: Rule) -> None:
    if new.key in REGISTRY:
        raise ValueError(f"Duplicate rule key: {new.key}")
    if new.category not in CATEGORIES or new.priority not in PRIORITIES:
        raise ValueError(f"Rule {new.key} has an unknown category or priority")
    REGISTRY[new.key] = new


def rule(key: str, category: str, title: str, *, ok: str, priority: str, why: str, fix: str, effort: str = "Quick"):
    def wrap(check: Callable[[Facts], Outcome]):
        register(Rule(key, category, title, ok, priority, why, fix, effort, check))
        return check
    return wrap
