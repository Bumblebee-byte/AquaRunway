# AquaRunway

[Launch AquaRunway](https://aquarunway.vercel.app) · [Planning assumptions](#what-the-model-means)

Open **index.html** in a modern browser. No installation, server, account or hardware is needed. All computation runs locally. Refresh resets the sample. Download your plan before closing.

## Plan a delivery

1. Choose Edit inputs. Change the sample site name, start date, available litres, capacity, daily demand and reliable daily inflow.
2. Enter a closing reserve, tanker size and per-trip price in rupees. Optionally import daily demand as a two-column CSV or simple Excel worksheet like example.csv. Use trusted files under 1 MB, with unique ISO dates and whole litres. Use a plain first worksheet named internally sheet1.xml. No formulas or merged cells. CSV is preferable.
3. Compare 7, 30 and 90 days. Try an outage or demand adjustment. Check risk days before comparing quotes.
4. Under Saved plans, keep a snapshot for each site. Identical names, start dates and periods replace the same snapshot. Totals group sites by exact dates. The 20 snapshots are temporary. Download a JSON plan per site to reopen in a later session. Files include usage readings. Store them privately. Alternate quotes are exploratory and not saved.
5. Download the daily CSV or print the complete plan. Confirm supplier availability separately.

## What the model means

Each site is independent. Combined budgets do not allocate a shared tanker fleet. The sample and weekly.csv are fictional. Try weekly.csv with a start date of 2026-12-01.

### Demand

Manual use stays constant. Editing that field detaches imported readings. With fewer than 28 earlier readings, the model uses their rounded mean. Otherwise it compares recent mean (up to 56 readings), last seven readings and weekday means on the last quarter of observations (up to 14). It picks the lowest mean absolute error, then refits on the available earlier observations. Weekdays with fewer than two observations use the recent mean. Missing dates are not filled. The scenario change applies after prediction. The selection score is not independent validation. Stale readings and unmodelled seasonality can distort estimates.

### Procurement

Each morning regular inflow is capped at tank capacity, followed by full tanker loads and then demand. Booking notice blocks deliveries on the first N days. The planner considers zero through the specified maximum trips per day (up to 50), with a fixed fee on delivery days plus per-trip prices. An alternate quote keeps the same fee, notice and trip limit.

For each closing stock, dynamic programming retains the schedule with least cumulative unmet demand, then smallest cumulative reserve deficit, then lowest cost. Ties prefer fewer trips and less stock held. Above 512 distinct states the search is pruned and the result is labelled approximate. Independent enumeration checks small cases. No schedule guarantees intraday service. The no-delivery comparison shows the first empty day, including an empty starting tank.

This is a daily approximation. It cannot guarantee continuous service, predict weather, monitor actual supply, order tankers, or schedule intraday refills. Confirm local conditions before making purchases.

## Checks

Run `node --test model.test.js planner.test.js`. For the optional browser smoke test, run `node browser.test.cjs` with playwright-core available and Chrome installed. See REVIEW.md for the review history.

The bundled XLSX decompressor is fflate 0.8.2, distributed under the accompanying MIT license.
