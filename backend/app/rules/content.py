"""Content rules: is the wording easy to read, clearly structured and about one thing?"""
from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule


def content_rule(*args, **kwargs):
    def wrap(check):
        rule(*args, **kwargs)(lambda f: NO_DATA if f.content is None else check(f.content))
        return check
    return wrap


@content_rule("little-copy", "content", "Very little to read", ok="Page has enough text", priority="High",
              why="Visitors need a few sentences to understand what you offer and decide whether it is for them.",
              fix="Explain what you offer, who it is for and what to do next, in your customers’ own words.", effort="Moderate")
def little_copy(c):
    n = c["word_count"]
    return PASSED if n >= 150 else failed(f"Visitors see about {n} words.", "High" if n < 50 else "Medium", n / 300)


@content_rule("hard-to-read", "content", "Text is hard to read", ok="Text is easy to read", priority="Medium",
              why="Most people skim. Long words and sentences make them give up sooner.",
              fix="Use shorter sentences and everyday words, and explain any term a customer may not know.", effort="Moderate")
def hard_to_read(c):
    if not c["english"]:
        return NOT_APPLICABLE  # the formula only works for English
    if c["readability"] is None:
        return NO_DATA
    ease = c["readability"]["reading_ease"]
    if ease >= 50:
        return PASSED
    return failed(f"Flesch reading ease is {ease} out of 100. 50 or more suits most readers.", "Medium" if ease < 30 else "Low", ease / 100)


@content_rule("long-sentences", "content", "Sentences are long", ok="Sentences are a comfortable length", priority="Low",
              why="Long sentences are tiring on a screen and hard to follow in a second language.",
              fix="Split sentences that carry more than one idea. Aim for an average below 20 words.", effort="Moderate")
def long_sentences(c):
    if not c["english"]:
        return NOT_APPLICABLE
    if c["readability"] is None:
        return NO_DATA
    n = c["readability"]["words_per_sentence"]
    return PASSED if n <= 22 else failed(f"Sentences average {n} words.")


@content_rule("long-paragraphs", "content", "Very long paragraphs", ok="Paragraphs are short enough to scan", priority="Low",
              why="A wall of text is skipped, especially on a phone.", fix="Break paragraphs up after three or four sentences, or turn them into a list.")
def long_paragraphs(c):
    n = c["long_paragraphs"]
    return failed(f"{n} {'paragraph has' if n == 1 else 'paragraphs have'} more than 120 words.") if n else PASSED


@content_rule("few-subheadings", "content", "Long text without subheadings", ok="Text is split up with headings", priority="Medium",
              why="People scan headings to find the part that matters to them.", fix="Add a descriptive subheading for every main point.")
def few_subheadings(c):
    if c["word_count"] < 300:
        return NOT_APPLICABLE
    needed = min(6, c["word_count"] // 300 + 1)
    return PASSED if c["headings"] >= needed else failed(f"{c['headings']} headings for about {c['word_count']} words.")


@content_rule("keyword-stuffing", "content", "One word is repeated too often", ok="Wording is varied", priority="Medium",
              why="Heavy repetition reads badly, and search engines treat it as a sign of spam.",
              fix="Replace some of the repeats with synonyms, or remove sentences that only repeat the keyword.")
def keyword_stuffing(c):
    if not c["keywords"] or c["word_count"] < 150:
        return NOT_APPLICABLE
    top = max((k for k in c["keywords"] if " " not in k["term"]), key=lambda k: k["density"], default=None)
    if not top or top["density"] <= 6 or top["count"] < 12:
        return PASSED
    return failed(f"“{top['term']}” is used {top['count']} times, which is {top['density']}% of all words.")


@content_rule("no-visuals", "content", "No images or video", ok="Page uses images or video", priority="Low",
              why="A picture shows a product, place or person faster than text can.", fix="Add at least one real photo, screenshot or short video.", effort="Moderate")
def no_visuals(c):
    return PASSED if c["media"] else failed("No image or video was found on the page.")


@rule("title-topic", "content", "Title does not mention the page’s main topic", ok="Title matches the page’s topic", priority="Low",
      why="When the title and the text agree, people and search engines understand the page faster.",
      fix="Use the page’s most important term near the start of the title.")
def title_topic(f: Facts):
    if f.content is None or f.seo is None:
        return NO_DATA
    terms = [k["term"] for k in f.content["keywords"] if " " not in k["term"]][:5]
    if not terms or not f.seo["title"]:
        return NOT_APPLICABLE
    words = f"{f.seo['title']} ".lower()
    return PASSED if any(t[:5] in words for t in terms) else failed(f"The most used words are {', '.join(terms)}. None is in the title.")
