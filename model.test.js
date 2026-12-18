const test = require("node:test"),
  assert = require("node:assert/strict"),
  forecast = require("./model");
const p = {
  stock: 72000,
  capacity: 100000,
  use: 18000,
  supply: 12000,
  reserve: 12000,
  size: 6000,
  price: 900,
  growth: 0,
  outage: 0,
};
test("30-day sample", () => {
  const f = forecast(p, 30);
  assert.equal(f.empty, 12);
  assert.equal(f.total, 20);
  assert.equal(f.cost, 18000);
  assert.equal(f.rows.find((r) => r.trips).day, 11);
});
test("outage ends and growth is applied", () => {
  const f = forecast({ ...p, growth: 10, outage: 2 }, 7);
  assert.equal(f.demand, 19800);
  assert.deepEqual(
    f.rows.slice(0, 3).map((r) => r.supply),
    [0, 0, 12000],
  );
});
test("unmet demand recorded even at zero reserve", () => {
  const f = forecast({ ...p, stock: 0, reserve: 0, use: 110000 }, 1);
  assert.equal(f.short, 14000);
  assert.equal(f.empty, 0);
});
test("overflow and full-load rounding never create or lose water", () => {
  for (const capacity of [100, 991, 50000])
    for (const size of [1, 32, 100])
      for (const growth of [-90, 0, 40, 200]) {
        const q = {
          ...p,
          stock: 50,
          use: 80,
          supply: 51,
          reserve: 22,
          capacity,
          size,
          growth,
          outage: 5,
        };
        const f = forecast(q, 90);
        let level = q.stock;
        for (const r of f.rows) {
          const available =
            Math.min(capacity, level + r.supply) + size * r.trips;
          assert.ok(
            available <= capacity &&
              r.level >= 0 &&
              Number.isInteger(r.trips) &&
              r.trips >= 0,
          );
          assert.equal(available - f.demand + r.gap, r.level);
          level = r.level;
        }
      }
});
