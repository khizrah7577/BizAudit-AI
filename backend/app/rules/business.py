"""Business rules: can a visitor tell what this is, trust it and get in touch?"""
from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule


def business_rule(*args, **kwargs):
    def wrap(check):
        rule(*args, **kwargs)(lambda f: NO_DATA if f.business is None else check(f.business))
        return check
    return wrap


@business_rule("no-cta", "business", "No clear call to action", ok="Page has a clear call to action", priority="High",
               why="Interested visitors leave when the next step is not obvious.",
               fix="Add one prominent button near the top that says what happens next, such as “Book a table” or “Get a quote”.")
def cta(b):
    if b["ctas"]:
        return PASSED
    # Button wording is only recognised in English.
    return failed("No button or link that invites visitors to act was recognised.") if b["english"] else NOT_APPLICABLE


@business_rule("no-contact", "business", "No way to get in touch", ok="Visitors can get in touch", priority="High",
               why="People check that there is someone to reach before they buy or book.",
               fix="Show a phone number, an email address or a contact form, and link to your contact page.")
def contact(b):
    found = b["emails"] or b["phone_links"] or b["phones_in_text"] or b["contact_page"] or b["forms"]
    return PASSED if found else failed("No email address, phone number, contact page or form was found.")


@business_rule("phone-not-tappable", "business", "Phone number cannot be tapped", ok="Phone number can be tapped to call", priority="Medium",
               why="On a phone, people expect to call with one tap.", fix='Link the number, for example <a href="tel:+15551234567">.')
def tappable_phone(b):
    if not b["phones_in_text"] and not b["phone_links"]:
        return NOT_APPLICABLE
    return PASSED if b["phone_links"] else failed(f"{b['phones_in_text'][0]} is plain text.")


@business_rule("no-proof", "business", "No trust signals", ok="Page shows trust signals", priority="Medium",
               why="New visitors look for proof that other people were happy with you.",
               fix="Add a few real reviews, customer names, certifications or a guarantee. Only use ones you can back up.", effort="Moderate")
def proof(b):
    if b["proof"]:
        return PASSED
    return failed("No reviews, customer names, certifications or guarantees were recognised.") if b["english"] else NOT_APPLICABLE


@business_rule("no-privacy-page", "business", "No privacy policy link", ok="Privacy policy is linked", priority="Medium",
               why="Visitors expect one, and privacy laws often require it if you collect any data.",
               fix="Publish a privacy policy and link to it in the footer.", effort="Moderate")
def privacy_page(b):
    return PASSED if b["privacy_page"] else failed("No link to a privacy policy was recognised.")


@business_rule("no-about-page", "business", "No “about” page link", ok="Page links to information about you", priority="Low",
               why="Knowing who is behind a site makes it easier to trust.", fix="Link to a short page about you, your team or your story.")
def about_page(b):
    return PASSED if b["about_page"] else failed("No link to an “about” page was recognised.")


@business_rule("no-social-links", "business", "No social media links", ok="Social profiles are linked", priority="Low",
               why="Active profiles show that a business is real and give people another way to follow you.",
               fix="Link the profiles you keep up to date. Leave out the ones you don’t.")
def social_links(b):
    return PASSED if b["social"] else failed("No links to social profiles were found.")


@business_rule("headline", "business", "Headline could say more", ok="Headline is a good length", priority="Low",
               why="The headline is often the only thing people read before they decide to stay.",
               fix="Say what you offer and for whom in about 3 to 15 words.")
def headline(b):
    if not b["headline"]:
        return NOT_APPLICABLE  # the missing H1 is reported under SEO
    n = len(b["headline"].split())
    return PASSED if 3 <= n <= 15 else failed(f"The headline “{b['headline']}” has {n} {'word' if n == 1 else 'words'}.")


@business_rule("long-form", "business", "Form asks for a lot", ok="Forms are short", priority="Low",
               why="Every extra field gives people a reason to stop.", fix="Ask only for what you need to reply. Collect the rest later.")
def long_form(b):
    if not b["forms"]:
        return NOT_APPLICABLE
    return PASSED if b["largest_form"] <= 8 else failed(f"The longest form has {b['largest_form']} fields.")
