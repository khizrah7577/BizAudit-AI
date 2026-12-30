from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, rule


def html_rule(*args, **kwargs):
    """A rule that needs the page's HTML; it reports no data when the HTML was not collected."""
    def wrap(check):
        rule(*args, **kwargs)(lambda f: NO_DATA if f.seo is None else check(f.seo))
        return check
    return wrap


@html_rule("noindex", "seo", "Page is hidden from search engines", ok="Page can be indexed", priority="Critical",
           why="With a noindex directive the page will not appear in search results at all.",
           fix="Remove the noindex directive from the robots meta tag or X-Robots-Tag header if the page should be found.")
def noindex(s):
    directives = f"{s['robots_meta'] or ''} {s['x_robots_tag'] or ''}".lower()
    return failed("A noindex directive was found.") if "noindex" in directives else PASSED


@html_rule("no-title", "seo", "Missing page title", ok="Page has a title", priority="High",
           why="The title is the headline people see in search results and browser tabs.",
           fix="Add a unique <title> that names the page and your business.")
def title_present(s):
    return PASSED if s["title"] else failed("No <title> was found.")


@html_rule("title-length", "seo", "Title length could be better", ok="Title length is good", priority="Low",
           why="Very short titles say little, and long ones are cut off in search results.",
           fix="Aim for roughly 10 to 65 characters with the most important words first.")
def title_length(s):
    if not s["title"]:
        return NOT_APPLICABLE
    n = len(s["title"])
    return PASSED if 10 <= n <= 65 else failed(f"The title is {n} characters long.")


@html_rule("no-description", "seo", "Missing meta description", ok="Page has a meta description", priority="Medium",
           why="Search engines often show it under your title, so it helps people decide to click.",
           fix="Write one or two sentences that say what the page offers and who it is for.")
def description_present(s):
    return PASSED if s["meta_description"] else failed("No meta description was found.")


@html_rule("description-length", "seo", "Meta description length could be better", ok="Meta description length is good",
           priority="Low", why="A long description is cut off and a very short one wastes the space.",
           fix="Aim for roughly 50 to 165 characters.")
def description_length(s):
    if not s["meta_description"]:
        return NOT_APPLICABLE
    n = len(s["meta_description"])
    return PASSED if 50 <= n <= 165 else failed(f"The description is {n} characters long.")


@html_rule("no-h1", "seo", "Missing H1 heading", ok="Page has a main heading", priority="High",
           why="The H1 tells visitors and search engines what the page is about.",
           fix="Add one clear H1 that describes the page.")
def h1_present(s):
    return PASSED if s["h1"] else failed("No H1 was found in the HTML.")


@html_rule("multiple-h1", "seo", "Several H1 headings", ok="One main heading", priority="Low",
           why="One main heading gives the page a clearer structure.", fix="Keep one H1 and use H2 for sections.")
def h1_single(s):
    if not s["h1"]:
        return NOT_APPLICABLE
    return PASSED if len(s["h1"]) == 1 else failed(f"{len(s['h1'])} H1 headings were found.")


@html_rule("no-h2", "seo", "No section headings", ok="Content uses section headings", priority="Low",
           why="Subheadings make content easier to scan and understand.",
           fix="Split the content into sections with H2 headings.")
def h2_present(s):
    return PASSED if s["h2"] else failed("The page has no H2 headings.")


@html_rule("no-canonical", "seo", "Missing canonical URL", ok="Canonical URL is set", priority="Low",
           why="When the same page has several addresses, ranking signals can be split between them.",
           fix='Add <link rel="canonical" href="…"> with the preferred address.')
def canonical(s):
    return PASSED if s["canonical"] else failed("No canonical link was found.")


@html_rule("open-graph", "seo", "Incomplete social sharing tags", ok="Social sharing tags are complete", priority="Low",
           why="Links shared on social networks and in chat apps will look plain.",
           fix="Add the missing Open Graph meta tags, including a share image.")
def open_graph(s):
    missing = [k for k in ("og:title", "og:description", "og:image") if not s["open_graph"].get(k)]
    return failed("Missing: " + ", ".join(missing) + ".", credit=1 - len(missing) / 3) if missing else PASSED


@html_rule("no-internal-links", "seo", "No internal links", ok="Page links to other pages", priority="Medium",
           why="Search engines discover your other pages by following links.",
           fix="Link to your main pages with normal <a href> links.")
def internal_links(s):
    return PASSED if s["internal_links"] else failed("No links to other pages of this site were found in the HTML.")


@html_rule("thin-content", "seo", "Very little text in the HTML", ok="Page has readable text content", priority="Medium",
           why="Search engines and answer engines have little to work with. Pages drawn only by JavaScript often look empty to them.",
           fix="Add useful copy, or render the page on the server so the text is in the HTML.", effort="Involved")
def thin_content(s):
    n = s.get("html_word_count", s["word_count"])
    return PASSED if n >= 150 else failed(f"About {n} words were found in the HTML.")


@html_rule("no-structured-data", "seo", "No structured data", ok="Structured data is present", priority="Low",
           why="Structured data helps search engines understand your business and can enable richer results.",
           fix="Add JSON-LD, for example Organization, LocalBusiness, Product or Article from schema.org.", effort="Moderate")
def structured_data(s):
    return PASSED if s["structured_data"] else failed("No JSON-LD or microdata was found.")


def _site_file(key):
    def check(f: Facts):
        found = f.site[key]
        return NO_DATA if found is None else PASSED if found else failed(f"No usable /{key.replace('_', '.')} was found.")
    return check


rule("no-robots-txt", "seo", "Missing robots.txt", ok="robots.txt is available", priority="Low",
     why="robots.txt tells crawlers what they may visit and where your sitemap is.",
     fix="Publish a /robots.txt file that allows your public pages and lists your sitemap.")(_site_file("robots_txt"))
rule("no-sitemap", "seo", "No XML sitemap found", ok="XML sitemap is available", priority="Medium",
     why="A sitemap helps search engines find every page, especially on new or large sites.",
     fix="Generate a sitemap, publish it at /sitemap.xml and list it in robots.txt.")(_site_file("sitemap_xml"))


@rule("broken-links", "seo", "Broken links", ok="No broken links found", priority="High",
      why="A dead link stops visitors in their tracks and wastes the time search engines spend on your site.",
      fix="Correct or remove each broken link, and redirect moved pages to their new address.")
def broken_links(f: Facts):
    if f.links is None:
        return NO_DATA
    if not f.links["checked"]:
        return NOT_APPLICABLE
    broken = f.links["broken"]
    if not broken:
        return PASSED
    return failed(f"{len(broken)} of {f.links['checked']} links checked are broken, for example {broken[0]['url']}.",
                  "High" if any(b["internal"] for b in broken) else "Medium", 1 - len(broken) / f.links["checked"])


@rule("heading-order", "seo", "Heading levels are skipped", ok="Headings are in order", priority="Low",
      why="Headings work like a table of contents. Gaps make the structure harder to follow, also for screen readers.",
      fix="Go down one level at a time: H1, then H2, then H3. Use CSS, not heading levels, to change text size.")
def heading_order(f: Facts):
    if f.content is None:
        return NO_DATA
    levels = [h["level"] for h in f.content["outline"]]
    if len(levels) < 2:
        return NOT_APPLICABLE
    skip = next(((a, b) for a, b in zip(levels, levels[1:]) if b > a + 1), None)
    return failed(f"An H{skip[0]} is followed directly by an H{skip[1]}.") if skip else PASSED
