# Walk-forward validation

## Purpose

The Backtesting view includes a chronological out-of-sample experiment. It checks whether simple historical heuristics perform differently from random selections when tested on later, unseen draw records. It is an evaluation tool, not a number predictor.

## Evaluation protocol

1. Draw records are ordered chronologically.
2. For each held-out draw, the training set contains only earlier records from the same game era (1–49, 1–50 or 1–52).
3. The selected training window uses the most recent 25, 50, 100 or 250 eligible same-era draws.
4. Three transparent heuristics each select seven numbers:
   - **Most frequent:** seven numbers with the highest training-window appearance counts.
   - **Least frequent:** seven numbers with the lowest training-window appearance counts.
   - **Most recently seen:** seven numbers whose latest appearance is most recent within the training window.
5. Each held-out draw is also tested against 250, 1,000 or 5,000 independently randomized seven-number lines drawn without replacement from that draw's valid pool.
6. The experiment reports mean main-number matches, a descriptive 95% normal-approximation interval for the mean, and the rates of 3+ and 4+ matches.

The test-period selector controls which later draws are scored. Earlier records remain available for training, but no record dated after a test draw can enter that draw's training window. The optional current-era filter restricts the held-out sequence to 1–52 draws.

## Interpretation and limitations

- The random baseline contains many simulated lines per held-out draw, so its match-count distribution is reported as percentages; heuristic distributions are counts of one prediction per held-out draw.
- The displayed intervals are descriptive normal approximations. They are not formal evidence of an edge and do not adjust for testing multiple strategies or parameter settings.
- Trying many windows, filters and heuristics creates selection bias. A strategy that appears better in one historical period may be benefiting from chance.
- The same seven-number line has the same probability as every other valid line in a fair independent draw. Historical frequency, absence and recency do not alter the next draw's odds.
- The historical dataset and any browser-imported additions should be checked against official results. The browser tool does not independently authenticate imported records.

The purpose is to measure claims honestly and reject strategies that do not outperform a fair random baseline out of sample—not to manufacture a winning system.
