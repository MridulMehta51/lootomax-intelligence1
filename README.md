# Lotto Max Intelligence

An independent, browser-based Lotto Max analytics workspace.

## Features

- Random selection generator with optional balanced parity, low/high distribution, sequence avoidance and portfolio overlap constraints.
- Four selections per simulated $6 play, reflecting the current Ontario format.
- Portfolio saving, number coverage and pairwise overlap matrix.
- CSV import/export for historical draw records.
- Frequency distribution from imported draws.
- Historical backtesting of saved lines against main draw numbers.
- Local browser storage; no account or backend required.

## Run locally

Open `index.html` in a modern browser. The app is a static single-page application and requires no build step.

## Historical CSV format

Required headers: `date,n1,n2,n3,n4,n5,n6,n7`

Optional: `bonus`

Use ISO dates (`YYYY-MM-DD`). Draws before 2026-04-14 are validated against 1–50; draws from 2026-04-14 onward are validated against 1–52. Verify imported data against official results.

## Important statistical limitation

A fair lottery draw is random and independent. Every valid selection has equal probability. Historical frequencies, gaps, pair counts, balance filters and backtests describe past data; they do not predict future results or improve the underlying odds. Diversifying a portfolio can reduce duplicated lines, but does not increase an individual line's jackpot probability.

This is not an OLG product and does not sell tickets or predict winning numbers.

## Official references

- [OLG Lotto Max — current game information](https://www.olg.ca/en/lottery/play-lotto-max-encore/about.html)
- [OLG — how to play](https://www.olg.ca/en/lottery/play-lotto-max-encore/how-to-play.html)
