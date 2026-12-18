# AquaRunway

Open **index.html** in a modern browser. No installation, server, account or hardware is needed. All computation runs locally. Refresh resets the sample. Print or export before closing.

## Plan a delivery

1. Choose Edit inputs. Change the sample site name, start date, available litres, capacity, daily demand and reliable daily inflow.
2. Enter a closing reserve, tanker size and per-trip price in rupees. Optionally import daily demand as a two-column CSV or simple Excel worksheet like example.csv. Use trusted files under 1 MB, with unique ISO dates and whole litres. Use a plain first worksheet named internally sheet1.xml. No formulas or merged cells. CSV is preferable.
3. Compare 7, 30 and 90 days. Try an outage or demand adjustment. Check risk days before comparing quotes.
4. Download the daily CSV or print the complete plan. Confirm supplier availability separately.

## What the model means

A deterministic planning estimate for one site, inspired by SIH1692. The sample is fictional. Import uses the mean of supplied rows, with no imputation for missing dates. High readings above 1.5 times the middle sorted value (upper middle for even counts) are flagged but retained.

Every morning the model adds regular supply up to capacity, then fits the minimum whole tanker loads needed to cover demand and the reserve, subject to remaining space. Demand is rounded up. Missing litres are recorded for that day and never carried as debt. The no-delivery series records the first empty day, including an empty starting tank. Charts show day-end levels. Quotes assume the same lead time and unlimited trips. Cost covers tanker deliveries only.

This is a daily approximation. It cannot guarantee continuous service, predict weather, monitor actual supply, order tankers, or schedule intraday refills. Confirm local conditions before making purchases.

## Checks

Run `node --test model.test.js`. For the optional browser smoke test, run `node browser.test.cjs` with playwright-core available and Chrome installed. See REVIEW.md for the review history.

The bundled XLSX decompressor is fflate 0.8.2, distributed under the accompanying MIT license.
