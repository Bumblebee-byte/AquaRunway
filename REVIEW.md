# Simulated stakeholder reviews

These are design reviews, not interviews, government endorsement or field validation.

## After d872497

- Minister — Can I defend the budget? Dates lacked a year and cost alone hid unacceptable service. Added a dated horizon, reserve flags and a second supplier calculation. The sample needs 20 trips at ₹900 over 30 days. The alternate quote needs 12 at ₹1,400, a ₹1,200 difference.
- Resident — Will we run out even after deliveries? Added total unmet litres, low reserve warnings and day-specific risks. Missing a reserve is distinct from failing to cover consumption.
- Field officer — Can I plan from a selected date? Added a start date, ISO export dates and tested a December–January transition.

## After 1cf1378

- Minister — A collapsed scenario could obscure a changed assumption. Show active adjustments above the outlook. Print the assumptions even when collapsed.
- Resident — A full load that cannot fit could still give a reassuring message. Prioritize shortage and reserve warnings over the first trip.
- Field officer — A 90-day schedule is slow to scan. Added a delivery/risk filter and empty state. Print and export retain the entire schedule.

## Acceptance checks

Checked forecast invariants across 27 combinations over 90 days, browser widths 320–1280, CSV and synthetic Excel worksheet import, scenario reset, shortage, year boundary export, filtered rows and PDF generation. Real-world testing still needs a site's daily logs, actual supplier limits and observations of intraday usage.
