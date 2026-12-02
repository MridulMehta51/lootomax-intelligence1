# Analytics methodology

## Historical game formats

The imported source dataset spans three Lotto Max number pools. The updater in `scripts/update_draws.py` defines the date boundaries:

- 1–49 before 2019-05-14
- 1–50 from 2019-05-14 through 2026-04-13
- 1–52 from 2026-04-14 onward

The dashboard validates imported records against these historical number pools. Current selections are generated from 1–52.

## Integrated source dataset

The dashboard loads the committed root `draws.csv` automatically. It includes 1,291 draw records dated 2009-09-25 to 2026-11-27. The original multi-source updater, GitHub Actions workflows and updater tests have also been copied into this repository.

The browser dashboard treats the committed CSV as the baseline. Additional records imported through the UI are saved in browser local storage and merged by draw date on startup.

## What the analytics mean

- **Frequency:** Number of appearances among imported main draw numbers.
- **Portfolio coverage:** Count of distinct numbers appearing across saved lines.
- **Overlap:** Number of shared values between two saved lines.
- **Backtest:** Counts main-number matches for saved lines against imported historical draws.
- **Generation filters:** Optional constraints for long consecutive runs, equal-gap sequences, odd/even balance, low/high balance and overlap.

## What the analytics do not mean

A fair lottery draw is random and independent. Every valid seven-number selection has the same probability under the applicable game rules. Historical frequency, recent absence, pair frequency, number gaps and visual balance do not make a number more or less likely in the next draw.

Filters change which combinations the generator emits. They do not improve the chance that a generated line matches the winning numbers. Portfolio diversification can reduce duplicated combinations within a group, but does not change the probability of an individual line winning.

Backtesting is descriptive, not predictive. Small samples, selection bias, data errors and trying many configurations can create misleading apparent advantages.

## Backtesting across game eras

A generated 1–52 line is only compared against historical draws where all seven selected numbers were in the valid number pool for that date. Lines containing values above that era's maximum are excluded from that draw comparison. The current backtest reports main-number matches only; it does not calculate bonus prize categories, Maxmillions or Maxplus.

## CSV schema

Required columns: `date,n1,n2,n3,n4,n5,n6,n7`

Optional column: `bonus`

- Dates use `YYYY-MM-DD`.
- Main numbers must be seven distinct integers in the correct range for that draw date.
- If provided, the bonus must be a valid number distinct from all seven main numbers.
- Imported records are not independently authenticated by the browser app. The original updater requires multiple sources to agree before accepting new draws; inspect its validation output and confirm results with official provincial lottery sources.

## Original data-maintenance pipeline

- `scripts/update_draws.py` collects draw results from multiple sources, cross-checks results for agreement and validates number ranges, bonus values and draw dates.
- `.github/workflows/update-draws.yml` schedules update checks.
- `.github/workflows/validate-draws.yml` validates changes to the draw dataset.
- `test_update_draws.py` contains regression tests for the update/validation utility.

## Official references

- OLG Lotto Max: https://www.olg.ca/en/lottery/play-lotto-max-encore/about.html
- OLG How to Play: https://www.olg.ca/en/lottery/play-lotto-max-encore/how-to-play.html
- Check current official game conditions before relying on prices, prize tiers or odds.


## Advanced research engine

The `research.js` module adds:
- Exposure-adjusted main-number frequencies. For each draw, expected appearances are accumulated as 7 divided by that draw's valid pool size for every number in that pool. This prevents the 1–49, 1–50 and 1–52 eras from being treated as equal exposure for numbers introduced later.
- Historical sample windows for all draws, each game era, and the latest 50, 100, 250 or 500 draws.
- Pair co-occurrence with per-draw expected probability 42 divided by m(m−1), where m is that draw's number pool.
- Triplet co-occurrence, current recency gaps, odd/even and low/high averages, adjacent-pair prevalence and overlap with the preceding draw.
- A chi-square-style descriptive discrepancy statistic. It is not presented as a calibrated p-value or formal significance result.
- A 10,000-trial Monte Carlo comparison of a saved portfolio against random portfolios with the same number of lines under simulated fair 7-of-52 draws.

Monte Carlo results should converge toward equal per-line hit rates. Differences in finite simulations are sampling noise. A portfolio's best-line statistic can vary with overlap between lines, but that does not improve any individual line's jackpot probability.
