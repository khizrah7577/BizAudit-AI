# Scoring

The code is `backend/app/rules/scoring.py`. The rules are in the other files in `backend/app/rules/`.

## Category scores

| Category | Weight in overall score | Where it comes from |
|---|---|---|
| Performance | 25% | Lighthouse mobile performance score, unchanged |
| SEO | 20% | BizAudit rules |
| Mobile | 15% | BizAudit rules, some of which use Lighthouse data |
| Accessibility | 15% | Lighthouse score; BizAudit rules when Lighthouse is unavailable |
| Security | 15% | BizAudit rules |
| Business | 5% | BizAudit rules |
| Content | 5% | BizAudit rules |

Availability is not scored. If a site is offline there are no scores at all.

## How rules become a score

Each rule has a weight set by its priority: Critical 10, High 6, Medium 3, Low 1.

`score = 100 × weight earned ÷ weight evaluated`

- A passed rule earns its full weight. A failed rule earns nothing, or part of it when the problem is partial (for example 2 of 10 images without alt text).
- A rule that makes no sense for the page (alt text on a page without images) is ignored.
- A rule whose data could not be collected is not counted against the site. If less than half of a category's weight could be evaluated, that category has no score.
- "Passed" counts only checks that finished. Checks that could not be measured are listed with a reason and never count as passed. A Lighthouse check that breaks off is missing data too.
- A critical failure, such as `noindex` or no HTTPS, limits its category to 40.

Example: High passed (6), Medium failed (3), Low passed (1) gives 7 ÷ 10 = 70.

## Overall score

The weighted average of the available categories. `coverage` says how much of the weight was available. Below 50% there is no overall score. Without the browser service, coverage is 60%, because performance and mobile are missing.

Grades: 90+ Excellent, 75+ Good, 50+ Needs work, below 50 Poor.

## Priority and speed limits

A rule has a default priority and can raise or lower it from the evidence. Speed rules use Google's published limits:

| Metric | Good | Poor |
|---|---|---|
| Largest Contentful Paint | 2.5 s | 4 s |
| Cumulative Layout Shift | 0.1 | 0.25 |
| Interaction to Next Paint (real visitors only) | 200 ms | 500 ms |
| First Contentful Paint | 1.8 s | 3 s |
| Total Blocking Time | 200 ms | 600 ms |
| Speed Index, mobile / desktop | 3.4 s / 1.3 s | 5.8 s / 2.3 s |

Every number except Interaction to Next Paint comes from Lighthouse. INP needs people, so it comes from visitors (the 75th percentile of at least 10 visits per device in 28 days) or from a PageSpeed key. Without either it reads "Field data unavailable". No other metric stands in for it.

Lighthouse derives Total Blocking Time and its score from Largest Contentful Paint, and Chrome records no LCP when all large content fades in from transparent or is drawn on a canvas. Such a page is measured again with its animations off, and the report says so. If there is still no LCP, Total Blocking Time comes from a separate run and there is no performance score.

Limits such as title length or word count are common guidelines, not search engine rules.
