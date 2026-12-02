# Analytics methodology

## Game format and era handling

Ontario's current Lotto Max format is seven distinct numbers from 1 to 52. A $6 play contains four selections. The current format took effect April 14, 2026. Historical draws before that date used 1–50. The CSV importer validates number ranges by draw date.

The main draw consists of seven main numbers and a separate bonus number. This application's current backtest reports main-number matches only; it does not calculate bonus prize categories, Maxmillions or Maxplus.

## What the analytics mean

- **Frequency:** Number of times a value appears among the imported main numbers.
- **Portfolio coverage:** Count of distinct values appearing across saved lines.
- **Overlap:** Number of shared values between two saved lines.
- **Backtest:** Counts main-number matches for saved lines against imported historical draws.
- **Generation filters:** Optional constraints for long consecutive runs, equal-gap sequences, odd/even balance, low/high balance and overlap.

## What the analytics do not mean

A fair lottery draw is random and independent. Every valid seven-number selection has the same chance in a draw. Historical frequency, recent absence, pair frequency, number gaps and visual balance do not make a number more or less likely in the next draw.

Filters change which combinations the generator emits. They do not improve the chance that a generated line matches the winning numbers. Portfolio diversification can reduce duplicated combinations within a group, but does not change the probability of an individual line winning.

Backtesting is descriptive, not predictive. Small samples, selection bias, data errors and trying many configurations can create misleading apparent advantages.

## CSV schema

Required columns: `date,n1,n2,n3,n4,n5,n6,n7`

Optional column: `bonus`

- Dates use `YYYY-MM-DD`.
- Main numbers must be distinct integers in the correct range for that draw date.
- If provided, the bonus must be a valid number distinct from the seven main numbers.
- Imported records are not independently authenticated. Check them against official provincial lottery sources.

## Official references

- OLG Lotto Max: https://www.olg.ca/en/lottery/play-lotto-max-encore/about.html
- OLG How to Play: https://www.olg.ca/en/lottery/play-lotto-max-encore/how-to-play.html
- Current game conditions are published by the Interprovincial Lottery Corporation and provincial lottery corporations. Check the current official conditions before relying on prices, prize tiers or odds.
