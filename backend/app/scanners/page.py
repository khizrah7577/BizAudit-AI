"""Content and business facts read from the page: wording, contact details, calls to action and trust signals."""
import re
from collections import Counter
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

STOPWORDS = frozenset("""a about above after again all also am an and any are as at be because been before being below between both but by can
could did do does doing down during each even every few for from further get got had has have having he her here hers him his how i if in into is
it its just like made make many may me might more most much must my new no nor not now of off on once one only or other our ours out over own per
same see she should so some such than that the their theirs them then there these they this those through to too under until up us use used very
was we well were what when where which while who whom why will with within without would you your yours""".split())
SOCIAL = {"facebook.com": "Facebook", "instagram.com": "Instagram", "linkedin.com": "LinkedIn", "x.com": "X", "twitter.com": "X",
          "youtube.com": "YouTube", "tiktok.com": "TikTok", "pinterest.com": "Pinterest", "github.com": "GitHub", "threads.net": "Threads",
          "wa.me": "WhatsApp", "whatsapp.com": "WhatsApp", "t.me": "Telegram", "bsky.app": "Bluesky", "discord.gg": "Discord", "discord.com": "Discord"}
CTA = re.compile(r"\b(buy|shop|order|get|start|try|book|schedule|contact|call|sign ?up|subscribe|join|download|request|reserve|donate|"
                 r"add to (cart|bag|basket)|quote|demo|apply|register|enquire|inquire|hire|pricing|plans|learn more|find out more|talk to)\b", re.I)
NOT_CTA = re.compile(r"\b(cookies?|accept|reject|decline|close|menu|search|skip to|log ?in|sign ?in|next|previous|back to top)\b", re.I)
EMAIL = re.compile(r"[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{2,63}){1,3}")
PHONE = re.compile(r"(?<![\w/.-])(?:\+\d[\d\s().-]{7,16}\d|\(\d{3}\)\s?\d{3}[-.\s]\d{4}|\d{3}[-.]\d{3}[-.]\d{4})(?![\w/-])")
PAGES = {"privacy": r"privacy|datenschutz|privacidad|confidentialit|riservatezza", "terms": r"\bterms|conditions|\bagb\b|impressum|imprint",
         "about": r"\babout\b|our story|who we are|über uns|sobre nosotros|à propos", "contact": r"\bcontact|get in touch|kontakt|contacto"}
PROOF = {"Testimonials or reviews": r"testimonial|what (our )?(customers|clients) say|customer reviews?|\breviews\b",
         "Customer names or case studies": r"trusted by|case stud(y|ies)|our (clients|customers|partners)|customer stories",
         "Guarantee or returns": r"money[- ]back|guarantee|warranty|free returns|refund",
         "Awards or certifications": r"\biso ?\d{4,5}\b|certified|accredited|award[- ]winning|\bsoc ?2\b"}
HIDDEN = ("script", "style", "noscript", "template", "svg", "iframe")


def _text(tag, limit: int = 200) -> str:
    return " ".join(tag.get_text(" ").split())[:limit]


def syllables(word: str) -> int:
    word = re.sub(r"[^a-z]", "", word.lower())
    if len(word) <= 3:
        return 1
    word = re.sub(r"(?:[^laeiouy]es|[^laeiouytd]ed|[^laeiouy]e)$", "", word)
    return max(1, len(re.findall(r"[aeiouy]{1,2}", word)))


def readability(blocks: list[str]) -> dict | None:
    """Flesch reading ease over sentences of running text. Only meaningful for English."""
    sentences = [s for b in blocks for s in re.split(r"(?<=[.!?])\s+", b) if len(s.split()) >= 4]
    words = [w for s in sentences for w in re.findall(r"[A-Za-z][A-Za-z'’-]*", s)]
    if len(words) < 100 or len(sentences) < 5:
        return None
    per_sentence = len(words) / len(sentences)
    ease = 206.835 - 1.015 * per_sentence - 84.6 * sum(map(syllables, words)) / len(words)
    return {"reading_ease": round(max(0, min(100, ease))), "words_per_sentence": round(per_sentence, 1), "sentences": len(sentences)}


def keywords(words: list[str]) -> list[dict]:
    """The most used words and two-word phrases, with their share of all words."""
    total = len(words)
    if total < 50:
        return []
    useful = [w if len(w) > 2 and w not in STOPWORDS and not w.isdigit() else None for w in words]
    single = Counter(w for w in useful if w)
    pairs = Counter(f"{a} {b}" for a, b in zip(useful, useful[1:]) if a and b and a != b)
    rows = [(w, n) for w, n in single.most_common(8) if n >= 2] + [(p, n) for p, n in pairs.most_common(4) if n >= 3]
    return [{"term": t, "count": n, "density": round(100 * n / total, 1)} for t, n in sorted(rows, key=lambda r: -r[1])]


def is_english(lang: str | None, words: list[str]) -> bool:
    if lang:
        return lang.lower().startswith("en")
    return bool(words) and sum(w in STOPWORDS for w in words) / len(words) > 0.2


def analyze(html: bytes | str, base_url: str) -> dict:
    """Returns {"content": …, "business": …}."""
    soup = BeautifulSoup(html, "html.parser")
    schema = " ".join(t.get_text() for t in soup.find_all("script", type="application/ld+json"))[:200_000]
    for tag in soup(HIDDEN):
        tag.decompose()
    body = soup.body or soup
    lang = (soup.html.get("lang") if soup.html else None) or None
    text = " ".join(body.get_text(" ").split())[:400_000]
    words = re.findall(r"[^\W_][\w'’-]*", text.lower())
    english = is_english(lang, words)
    links = [(a, _text(a, 80), a["href"].strip()) for a in body.find_all("a", href=True)]
    host = (urlsplit(base_url).hostname or "").removeprefix("www.")

    blocks = [_text(t, 3000) for t in body.find_all(["p", "li", "blockquote", "dd"])
              if not t.find(["p", "li"]) and not t.find_parent(["nav", "footer", "header"])]
    headings = [(int(h.name[1]), _text(h, 120)) for h in body.find_all(re.compile(r"^h[1-6]$"))]
    long_paragraphs = sum(1 for p in body.find_all("p") if len(p.get_text(" ").split()) > 120)
    content = {
        "language": lang, "english": english, "word_count": len(words), "keywords": keywords(words) if english else [],
        "readability": readability(blocks) if english else None, "headings": len(headings),
        "outline": [{"level": n, "text": t} for n, t in headings[:40]],
        "long_paragraphs": long_paragraphs, "reading_minutes": max(1, round(len(words) / 220)) if words else 0,
        "media": len(body.find_all(["img", "picture", "video"])),
    }

    social = {}
    for _, _, href in links:
        target = (urlsplit(urljoin(base_url, href)).hostname or "").removeprefix("www.") if href.startswith(("http", "//")) else ""
        name = next((label for domain, label in SOCIAL.items() if target == domain or target.endswith("." + domain)), None)
        # A site is not "linking to its profile" on itself, and share buttons are not profiles.
        if name and target != host and not re.search(r"/sharer|/intent/|/share\b|shareArticle", href):
            social.setdefault(name, href[:300])
    ctas = []
    for el in body.find_all(["a", "button", "input"]):
        label = (el.get("value") or "") if el.name == "input" and el.get("type") in ("submit", "button") else "" if el.name == "input" else _text(el, 60)
        styled = el.name != "a" or re.search(r"btn|button|cta", " ".join(el.get("class") or []), re.I)
        if not label or len(label.split()) > 6 or NOT_CTA.search(label):
            continue
        if (CTA.search(label) and (styled or not el.find_parent(["nav", "footer"]))) or (not english and styled and el.name != "a"):
            ctas.append(label)
    pages = {name: next((urljoin(base_url, href)[:300] for _, label, href in links if re.search(pattern, f"{label} {href}", re.I)), None)
             for name, pattern in PAGES.items()}
    classes = " ".join(" ".join([*(t.get("class") or []), t.get("id") or ""]) for t in body.find_all(["section", "div", "ul"], limit=3000))
    proof = [name for name, pattern in PROOF.items() if re.search(pattern, text[:200_000], re.I)] if english else []
    if re.search(r"testimonial|reviews?\b", classes, re.I) and "Testimonials or reviews" not in proof:
        proof.append("Testimonials or reviews")
    if "aggregateRating" in schema:
        proof.append("Star rating in structured data")
    mails = {h[7:].split("?")[0].strip().lower() for _, _, h in links if h.lower().startswith("mailto:")} - {""}
    phones = {re.sub(r"\s+", " ", h[4:]).strip() for _, _, h in links if h.lower().startswith("tel:")} - {""}
    forms = [f for f in body.find_all("form") if "search" not in f"{f.get('role')} {f.get('action')} {f.get('class')} {f.get('id')}".lower()
             and f.find(["textarea", "input"])]
    fields = [len([i for i in f.find_all(["input", "select", "textarea"]) if i.get("type") not in ("hidden", "submit", "button", "reset", "image")])
              for f in forms]
    h1 = next((t for n, t in headings if n == 1), None)
    business = {
        "english": english, "emails": sorted(mails | set(EMAIL.findall(text)))[:3], "phone_links": sorted(phones)[:3],
        "phones_in_text": sorted({m.strip() for m in PHONE.findall(text)})[:3], "address": bool(body.find("address") or '"PostalAddress"' in schema),
        "map": bool(re.search(r"google\.[a-z.]+/maps|maps\.app\.goo\.gl|openstreetmap\.org", str(body)[:1_000_000])),
        "contact_page": pages["contact"], "forms": len(forms), "largest_form": max(fields, default=0),
        "social": [{"name": n, "url": u} for n, u in social.items()], "ctas": list(dict.fromkeys(ctas))[:10], "cta_count": len(ctas),
        "privacy_page": pages["privacy"], "terms_page": pages["terms"], "about_page": pages["about"], "proof": proof, "headline": h1,
    }
    return {"content": content, "business": business}
