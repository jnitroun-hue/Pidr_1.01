# Reviewer sample rounds — Golden Must

Use these simulation ids with bet replay (`event` = id, `mode` as below). After math is published in Studio, copy the published **game version** into replay URLs.

| Mode | Kind | Simulation id | Payout (× base) |
| --- | --- | ---: | ---: |
| base | loss | 0 | 0.00 |
| base | small win | 2 | 0.32 |
| base | big win | 17 | 346.32 |
| base | max in book | 24643 | 5000.00 |
| base | bonus / free spins | 172 | 5.20 |
| ante | loss | 0 | 0.00 |
| ante | small win | 2 | 0.32 |
| ante | big win | 559 | 306.68 |
| ante | max in book | 21464 | 5000.00 |
| ante | bonus / free spins | 80 | 5.36 |
| feature | big win | 24 | 72.96 |
| feature | max in book | 84927 | 2872.80 |
| feature | bonus / free spins | 0 | 14.00 |
| super | big win | 0 | 249.80 |
| super | max in book | 82702 | 3281.48 |
| super | bonus / free spins | 0 | 249.80 |

Replay query params: `replay=true`, `game=<actual Studio game ID>`, `mode=<mode>`, `event=<id>`, plus `version=<published replay version>`, `rgs_url`, `currency` and `amount` in millionths of the base stake.
