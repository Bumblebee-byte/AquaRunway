const test = require("node:test"),
  assert = require("node:assert/strict"),
  forecast = require("./model");
const p = {
  use: 6,
  stock: 10,
  capacity: 18,
  size: 4,
  price: 10,
  reserve: 3,
  supply: 1,
  outage: 0,
  growth: 0,
  fee: 12,
  lead: 0,
  limit: 2,
};
test("matches exhaustive enumeration with lead times, caps, variable demand and daily fees", () => {
  for (let stock = 0; stock <= 18; stock += 3)
    for (let lead = 0; lead <= 2; lead++)
      for (let supply = 0; supply <= 8; supply += 2) {
        const series = [4, 6, 11, 5, 9],
          plan = forecast({ ...p, stock, lead, supply, series }, 5);
        const candidates = [];
        for (let path = 0; path < 243; path++) {
          let level = stock,
            cost = 0,
            short = 0,
            deficit = 0,
            valid = true;
          for (let d = 0; d < 5; d++) {
            let t = Math.floor(path / 3 ** d) % 3;
            level = Math.min(18, level + supply) + t * 4;
            if (level > 18 || (d < lead && t)) {
              valid = false;
              break;
            }
            cost += t ? 10 * t + 12 : 0;
            level -= series[d];
            short += Math.max(0, -level);
            level = Math.max(0, level);
            deficit += Math.max(0, 3 - level);
          }
          if (valid) candidates.push([short, deficit, cost]);
        }
        candidates.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
        assert.deepEqual([plan.short, plan.deficit, plan.cost], candidates[0]);
      }
});
test("bundles loads when the dispatch fee saves money", () => {
  const f = forecast({ ...p, use: 4, supply: 0, stock: 0, reserve: 0 }, 4);
  assert.equal(f.cost, 64);
  assert.equal(f.rows.filter((r) => r.trips).length, 2);
});
test("learns weekly demand without reading future observations", () => {
  const h = Array.from({ length: 56 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    value: i % 7 === 0 ? 500 : 100,
  }));
  h.push({ date: "2026-02-26", value: 99999999 });
  const f = forecast.demandProfile(h.reverse(), "2026-02-26", 7, 0);
  assert.equal(f.error, 0);
  assert.equal(f.index, 2);
  assert.deepEqual(f.series, [500, 100, 100, 100, 100, 100, 100]);
});
test("insufficient history uses only earlier readings", () => {
  assert.deepEqual(
    forecast.demandProfile(
      [
        { date: "2026-01-01", value: 12 },
        { date: "2026-02-01", value: 20 },
      ],
      "2026-01-02",
      2,
      5,
    ).series,
    [12, 12],
  );
});
