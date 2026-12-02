# Lotto Max Intelligence

An independent browser-based Lotto Max analytics workspace, now populated with the historical dataset and data-maintenance pipeline from the original [MridulMehta51/lootomax](https://github.com/MridulMehta51/lootomax) repository.

## Integrated from the original repository

- `draws.csv`: 1,291 historical draws from 2009-09-25 through 2026-11-27.
- `scripts/update_draws.py`: multi-source draw collection and cross-checking utility.
- `.github/workflows/update-draws.yml`: scheduled draw update workflow.
- `.github/workflows/validate-draws.yml`: dataset validation workflow.
- `test_update_draws.py`: automated tests for the updater and validation rules.
- `legacy/`: preserved copies of the original web pages, stylesheet and favicon.

The original repository is unchanged. The new dashboard loads the committed root `draws.csv` automatically and merges it with any browser-local imported records.

## Current features

- Random selection generator with optional parity, low/high distribution, sequence-avoidance and portfolio-overlap constraints.
- Four selections per simulated $6 play.
- Portfolio saving, number coverage and pairwise overlap matrix.
- Historical CSV import/export.
- Exposure-adjusted frequency analysis across the 1–49, 1–50 and 1–52 game eras.
- Pair and triplet co-occurrence, observed-vs-expected ratios, recency gaps, parity and consecutive-number summaries.
- Selectable historical windows: all draws, each game era, and rolling latest 50/100/250/500 draws.
- 10,000-trial Monte Carlo comparison of a saved portfolio against equally sized random portfolios.
- Backtesting of saved lines against historical main numbers.
- Chronological walk-forward validation: frequency, cold-number and recency heuristics are trained only on prior same-era draws and evaluated on unseen draws against randomized baselines.
- Advanced probability tools with exact hypergeometric match odds, group-play cost/prize splitting and portfolio Monte Carlo simulation.
- Advanced interactive dashboards for rolling number trends, era-adjusted profiles, draw-sum and structure distributions, pair co-occurrence, selected-number relationships and saved-portfolio coverage.
- Local browser storage for user-created portfolios and additional imports.

## Run locally

Serve the repository directory over HTTP (rather than opening the HTML file directly, because the dashboard fetches `draws.csv`):

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

No frontend build step is required.

## Historical CSV format

Required headers: `date,n1,n2,n3,n4,n5,n6,n7`

Optional header: `bonus`

The application and updater account for all three historical number pools:

- 1–49 before 2019-05-14
- 1–50 from 2019-05-14 through 2026-04-13
- 1–52 from 2026-04-14 onward

Dates use ISO format (`YYYY-MM-DD`). Imported data is not independently authenticated by the browser app; use the updater validation and official/provincial sources.

## Important statistical limitation

A fair lottery draw is random and independent. Every valid selection has equal probability under the applicable game rules. Historical frequencies, gaps, pairs, balance filters and backtests describe past data; they do not predict future results or improve the underlying odds. Diversifying a portfolio can reduce duplicated lines, but does not increase the probability of an individual line winning.

This is not an OLG product and does not sell tickets or predict winning numbers.

## Advanced research engine

The dashboard's `research.js` module computes descriptive statistics directly from the committed dataset. The `dashboards.js` module adds filterable visual dashboards and portfolio coverage summaries. Expected number and pair counts are adjusted for the valid number pool on each historical draw date. The Monte Carlo panel compares a saved portfolio with fresh random portfolios under simulated fair 7-of-52 draws. These are exploratory diagnostics, not predictive models or evidence of a winning edge.

## Documentation

- [Historical dataset audit](docs/HISTORICAL-DATA-AUDIT.md)
- [Analytics methodology](docs/ANALYTICS-METHODOLOGY.md)
- [Walk-forward validation methodology](docs/WALK-FORWARD-VALIDATION.md)
- [Original project snapshot](legacy/)

## Official references

- [OLG Lotto Max](https://www.olg.ca/en/lottery/play-lotto-max-encore/about.html)
- [OLG How to Play](https://www.olg.ca/en/lottery/play-lotto-max-encore/how-to-play.html)


## Public-facing business website

The site includes an independent-project brand identity, About, Plans & Pricing (clearly marked as free/current and future offerings), Contact & Support via GitHub, FAQ, and plain-language privacy, terms and responsible-play information. No invented company registration, staffed support team, business address, email, subscription or payment system is represented as live. The platform is not affiliated with OLG or the official Lotto Max operator.


## Installable app and offline support

The site is a Progressive Web App (PWA). On supported browsers, use the install prompt or the browser's install menu to add it to your home screen. The application shell and analytics modules are cached for offline opening after the first successful visit. Historical draw data is refreshed from the network when available and falls back to the most recently cached copy while offline. Local portfolios and group plans remain in that browser's local storage; they are not synced between devices.

Offline mode does not guarantee that the latest draw data is available. Check the dataset timestamp and reconnect before relying on updates.


## Learning Academy

The Learning Academy provides five self-paced lessons and interactive quizzes on combination odds, independent draws, historical frequency, portfolio coverage and selection-pattern myths. Quiz progress and the final portfolio challenge are stored locally in the browser and can be included in a My Data backup. Completing lessons does not provide predictions or improve lottery odds.
