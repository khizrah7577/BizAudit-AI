from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule
from .seo import html_rule


def _screens(f: Facts):
    return ((f.lab or {}).get("layout") or {}).get("sizes")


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
    phone = _screens(f)[1] if _screens(f) else None
    counted = f"{phone['tiny_targets']} of {phone['targets']} buttons and links are smaller than 24×24 pixels." if phone and phone["tiny_targets"] else ""
    if ok is None:  # Lighthouse also looks at spacing, so its verdict comes first.
        if not phone or not phone["targets"]:
            return NO_DATA
        return failed(counted) if phone["tiny_targets"] > phone["targets"] * 0.1 else PASSED
    return PASSED if ok else failed(counted or "Lighthouse reported touch targets that are too small or too close together.")


@html_rule("responsive-images", "mobile", "Images are not responsive", ok="Images adapt to screen size", priority="Low",
           why="Phones download desktop-sized images, which wastes data and time.",
           fix="Offer several sizes with srcset and sizes, or use an image service that does it.", effort="Moderate")
def responsive_images(s):
    if s["images_total"] < 3:
        return NOT_APPLICABLE
    return PASSED if s["responsive_signals"]["srcset_images"] else failed(f"None of the {s['images_total']} images uses srcset.")


@rule("sideways-scroll", "mobile", "Page scrolls sideways on small screens", ok="Page fits small screens", priority="High",
      why="Content that runs off the side is easy to miss and makes the page feel broken.",
      fix="Give wide images, tables and boxes max-width: 100%, and let long rows wrap.", effort="Moderate")
def sideways_scroll(f: Facts):
    screens = _screens(f)
    if not screens:
        return NO_DATA
    wide = [s for s in screens if s["overflow"] > 5]
    if not wide:
        return PASSED
    worst = max(wide, key=lambda s: s["overflow"])
    cause = f" The widest part is {worst['wide'][0]}." if worst["wide"] else ""
    return failed(f"At {', '.join(str(s['width']) for s in wide)} pixels wide, content sticks out by up to {worst['overflow']} pixels.{cause}",
                  "Medium" if all(s["width"] >= 768 for s in wide) else None)


@rule("small-text", "mobile", "Text is too small on phones", ok="Text is large enough on phones", priority="Medium",
      why="People should not have to zoom in to read.", fix="Use at least 16 pixels for body text and 12 for small notes.")
def small_text(f: Facts):
    screens = _screens(f)
    share = screens[1]["small_text_share"] if screens else None
    if share is None:
        return NO_DATA
    return PASSED if share <= 15 else failed(f"{share}% of the text is smaller than 12 pixels on a phone.")
