from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule
from .seo import html_rule


@html_rule("missing-alt", "accessibility", "Images without alt text", ok="Images have alt attributes", priority="High",
           why="Screen readers and image search rely on alt text to know what a picture shows.",
           fix='Describe meaningful images in the alt attribute and use alt="" for decorative ones.')
def image_alt(s):
    total, missing = s["images_total"], s["images_missing_alt"]
    if not total:
        return NOT_APPLICABLE
    if not missing:
        return PASSED
    share = missing / total
    return failed(f"{missing} of {total} images have no alt attribute.", "High" if share > 0.5 else "Medium", 1 - share)


@html_rule("no-lang", "accessibility", "Page language is not declared", ok="Page language is declared", priority="Medium",
           why="Screen readers and translation tools need the language to pronounce and translate text correctly.",
           fix='Add the language to the html tag, for example <html lang="en">.')
def language(s):
    return PASSED if s["lang"] else failed("The <html> tag has no lang attribute.")


@html_rule("unlabelled-fields", "accessibility", "Form fields without labels", ok="Form fields have labels", priority="High",
           why="People using a screen reader cannot tell what to type, so they may abandon the form.",
           fix="Give each field a <label> or an aria-label. A placeholder is not a label.")
def form_labels(s):
    total, missing = s["form_fields"], s["form_fields_unlabelled"]
    if not total:
        return NOT_APPLICABLE
    return failed(f"{missing} of {total} form fields have no label.", credit=1 - missing / total) if missing else PASSED


@html_rule("empty-links", "accessibility", "Links without a name", ok="Links have readable names", priority="Medium",
           why="A link that contains only an unlabelled icon is announced as just “link”.",
           fix="Add link text, an aria-label, or alt text on the image inside the link.")
def link_names(s):
    if not s["links_total"]:
        return NOT_APPLICABLE
    n = s["links_unnamed"]
    return failed(f"{n} links have no text or label.", credit=1 - n / s["links_total"]) if n else PASSED


# Problems that already have a finding of their own.
COVERED = {"image-alt", "html-has-lang", "label", "link-name", "target-size"}


def _axe(impacts):
    def check(f: Facts):
        axe = (f.lab or {}).get("axe")
        if not axe:
            return NO_DATA
        found = [v for v in axe["violations"] if v["impact"] in impacts and v["id"] not in COVERED]
        if not found:
            return PASSED
        listed = "; ".join(f"{v['help']} ({v['count']} {'place' if v['count'] == 1 else 'places'})" for v in found[:3])
        return failed(f"axe-core found: {listed}{f'; and {len(found) - 3} more' if len(found) > 3 else ''}.")
    return check


_WHY = "These barriers can make parts of the page unusable for people who use a keyboard or a screen reader."
_FIX = "Open the axe-core list in the Accessibility report. It names the first affected element for each problem."
rule("axe-critical", "accessibility", "Critical accessibility barriers", ok="No critical barriers found by axe-core", priority="High",
     why=_WHY, fix=_FIX, effort="Moderate")(_axe({"critical"}))
rule("axe-serious", "accessibility", "Serious accessibility problems", ok="No serious problems found by axe-core", priority="Medium",
     why=_WHY, fix=_FIX, effort="Moderate")(_axe({"serious"}))
rule("axe-moderate", "accessibility", "Smaller accessibility problems", ok="No smaller problems found by axe-core", priority="Low",
     why="They make the page harder to use, even if it still works.", fix=_FIX)(_axe({"moderate", "minor"}))
