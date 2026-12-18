function forecast(p, days) {
  const demand = Math.ceil((p.use * (100 + p.growth)) / 100);
  let level = p.stock,
    base = level,
    empty = level ? null : 0,
    total = 0,
    short = 0;
  const rows = [];
  for (let i = 1; i <= days; i++) {
    const supply = i <= p.outage ? 0 : p.supply;
    base = Math.min(p.capacity, base + supply) - demand;
    if (base <= 0 && empty === null) empty = i;
    base = Math.max(0, base);
    level = Math.min(p.capacity, level + supply);
    const trips = Math.min(
      Math.floor((p.capacity - level) / p.size),
      Math.max(0, Math.ceil((demand + p.reserve - level) / p.size)),
    );
    level += trips * p.size - demand;
    const gap = Math.max(0, -level);
    short += gap;
    level = Math.max(0, level);
    total += trips;
    rows.push({ day: i, base, level, trips, gap, supply });
  }
  return { rows, demand, total, short, empty, cost: total * p.price };
}
if (typeof module !== "undefined") module.exports = forecast;
