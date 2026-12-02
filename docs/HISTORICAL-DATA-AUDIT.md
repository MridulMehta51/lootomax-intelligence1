# Historical dataset audit

## Source and coverage

- Source: original repository `MridulMehta51/lootomax/draws.csv` (main branch at import time).
- Imported into this repository as root `draws.csv`.
- Draw records: **1,291**.
- First draw date: **2009-09-25**.
- Latest draw date in the imported snapshot: **2026-11-27**.
- Unique draw dates: **1,291**.
- Duplicate draw dates: **0**.
- Repeated seven-number main combinations in the dataset: **0**.
- Draw weekday checks against the source updater's rules: **0 exceptions**.
- Number-range, distinct-main-number and bonus-separation checks: **0 invalid records**.

## Number-pool eras

| Era | Date range | Draws |
|---|---|---:|
| 1–49 | Before 2019-05-14 | 503 |
| 1–50 | 2019-05-14 to 2026-04-13 | 722 |
| 1–52 | 2026-04-14 onward | 66 |
| **Total** | 2009-09-25 to 2026-11-27 | **1,291** |

## Most frequent numbers within each era

These are simple historical counts of main-number appearances. They are not forecasts. The number pool and sample size differ by era, so counts should not be compared across eras as if they had identical exposure.

| Era | Highest observed counts |
|---|---|
| 1–49 (503 draws) | 24: 89; 28: 88; 39: 88; 19: 85; 2: 84 |
| 1–50 (722 draws) | 36: 116; 46: 116; 7: 115; 19: 114; 22: 113 |
| 1–52 (66 draws) | 43: 14; 11: 13; 23: 13; 6: 12; 12: 12 |

## Least frequent numbers within each era

Low historical counts do not mean a number is due.

| Era | Lowest observed counts |
|---|---|
| 1–49 (503 draws) | 4: 54; 21: 57; 33: 59; 40: 59; 49: 60 |
| 1–50 (722 draws) | 42: 87; 47: 87; 49: 87; 41: 89; 8: 90 |
| 1–52 (66 draws) | 2: 4; 16: 4; 27: 4; 14: 5; 29: 5 |

## Interpretation

The 1–52 era currently contains only 66 records in this imported snapshot, so its frequency rankings are especially noisy. Even a large historical sample does not create predictive power for an independent fair draw. Use these summaries for data exploration and validation only.

## Reproducibility

The original update and validation logic was copied into this repository:

- `scripts/update_draws.py`
- `.github/workflows/update-draws.yml`
- `.github/workflows/validate-draws.yml`
- `test_update_draws.py`

The legacy UI pages are preserved under `legacy/`. The original source repository was not modified.
