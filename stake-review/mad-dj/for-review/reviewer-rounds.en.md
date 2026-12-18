# Reviewer sample rounds — mad-dj

Use these simulation ids with bet replay (`event` = id, `mode` as below). After math is published in Studio, copy the published **game version** into replay URLs.

| Mode | Kind | Simulation id | Payout (× base) |
| --- | --- | ---: | ---: |
| base | loss | 0 | 0.00 |
| base | small win | 1 | 0.78 |
| base | big win | 1113 | 232.77 |
| base | max in book | 33297 | 856.96 |
| base | bonus / free spins | 1113 | 232.77 |
| ante | loss | 0 | 0.00 |
| ante | small win | 1 | 0.30 |
| ante | big win | 559 | 91.28 |
| ante | max in book | 55665 | 654.26 |
| ante | bonus / free spins | 559 | 91.28 |
| feature | big win | 0 | 108.49 |
| feature | max in book | 14667 | 8000.00 |
| feature | bonus / free spins | 0 | 108.49 |
| super | big win | 0 | 390.07 |
| super | max in book | 12616 | 8000.00 |
| super | bonus / free spins | 0 | 390.07 |

Replay query params: `replay=true`, `game=<actual Studio game ID>`, `mode=<mode>`, `event=<id>`, plus `version=<published version>`, `rgs_url`, `currency` and `amount` in millionths of the base stake.

