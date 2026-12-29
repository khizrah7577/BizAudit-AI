from .base import NOT_APPLICABLE, PASSED, failed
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
