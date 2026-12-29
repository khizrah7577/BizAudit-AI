from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule
from .seo import html_rule


@html_rule("viewport", "mobile", "Viewport is not mobile ready", ok="Viewport is set for mobile", priority="High",
           why="Without it, phones show a shrunken desktop page that people have to pinch and zoom.",
           fix='Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the head.')
def viewport(s):
    value = s["viewport"] or ""
    return PASSED if "width=device-width" in value.replace(" ", "").lower() else failed(f"Viewport meta: {value or 'missing'}.")


@rule("mobile-score", "mobile", "Slow on mobile", ok="Fast on mobile", priority="Critical",
      why="Phones have slower processors and networks, so a heavy page loses mobile visitors first.",
      fix="Work through the speed fixes in this report, starting with images and unused JavaScript.", effort="Involved")
def mobile_speed(f: Facts):
    score = f.mobile["score"]
    if score is None:
        return NO_DATA
    if score >= 90:
        return PASSED
    level = "Critical" if score < 25 else "High" if score < 50 else "Medium"
    return failed(f"Lighthouse gives the mobile page {score} out of 100. 90 or more is good.", level, score / 100)


@rule("tap-targets", "mobile", "Tap targets are too small or too close", ok="Tap targets are large enough", priority="Medium",
      why="Small or crowded buttons are hard to press with a thumb.",
      fix="Make targets at least 24×24 CSS pixels and leave space between them.", effort="Moderate")
def tap_targets(f: Facts):
    ok = f.mobile["tap_target_passed"]
    return NO_DATA if ok is None else PASSED if ok else failed("Lighthouse reported touch target size problems.")


@html_rule("responsive-images", "mobile", "Images are not responsive", ok="Images adapt to screen size", priority="Low",
           why="Phones download desktop-sized images, which wastes data and time.",
           fix="Offer several sizes with srcset and sizes, or use an image service that does it.", effort="Moderate")
def responsive_images(s):
    if s["images_total"] < 3:
        return NOT_APPLICABLE
    return PASSED if s["responsive_signals"]["srcset_images"] else failed(f"None of the {s['images_total']} images uses srcset.")
