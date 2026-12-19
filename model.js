// All paths ending at the same stock face identical future choices.
// Keep only the best prefix, prioritising service before spending.
function rank(a, b) {
  return (
    a.short - b.short ||
    a.deficit - b.deficit ||
    a.cost - b.cost ||
    a.total - b.total ||
    a.held - b.held
  );
}
function forecast(p, days) {
  const { limit = 20, lead = 0, fee = 0 } = p;
  const demand = Math.ceil((p.use * (100 + p.growth)) / 100);
  let base = p.stock,
    empty = base ? null : 0,
    approx = false;
  let states = [
    { level: base, short: 0, deficit: 0, cost: 0, total: 0, held: 0 },
  ];
  for (let i = 1; i <= days; i++) {
    const use = Math.ceil(
      ((p.series?.[i - 1] ?? p.use) * (100 + p.growth)) / 100,
    );
    const supply = i <= p.outage ? 0 : p.supply;
    base = Math.max(0, Math.min(p.capacity, base + supply) - use);
    if (!base && empty === null) empty = i;
    const next = new Map();
    for (const prev of states) {
      const opening = Math.min(p.capacity, prev.level + supply);
      const max =
        i <= lead
          ? 0
          : Math.min(limit, Math.floor((p.capacity - opening) / p.size));
      for (let trips = 0; trips <= max; trips++) {
        const net = opening + trips * p.size - use,
          level = Math.max(0, net),
          gap = Math.max(0, -net);
        const dailyCost = trips * p.price + (trips ? fee : 0);
        const node = {
          level,
          short: prev.short + gap,
          deficit: prev.deficit + Math.max(0, p.reserve - level),
          cost: prev.cost + dailyCost,
          total: prev.total + trips,
          held: prev.held + level,
        };
        if (next.has(level) && rank(next.get(level), node) <= 0) continue;
        node.prev = prev;
        node.row = {
          day: i,
          base,
          level,
          trips,
          gap,
          supply,
          use,
          dailyCost,
          orderDay: trips ? i - lead : null,
        };
        next.set(level, node);
      }
    }
    states = [...next.values()];
    if (states.length > 512) {
      // Bound browser work. Keep a range of low and high stock positions.
      approx = true;
      states.sort((a, b) => a.level - b.level);
      const best = states.reduce((a, b) => (rank(a, b) <= 0 ? a : b));
      states = [
        best,
        ...Array.from(
          { length: 511 },
          (_, j) => states[Math.round((j * (states.length - 1)) / 510)],
        ),
      ];
    }
  }
  let best = states.sort(rank)[0];
  const { total, cost, short, deficit } = best,
    rows = [];
  while (best.row) {
    rows.unshift(best.row);
    best = best.prev;
  }
  return { rows, demand, total, cost, short, empty, deficit, approx };
}
function demandProfile(history, start, days, use) {
  const samples = history
    .filter((r) => r.date < start)
    .sort((a, b) => a.date.localeCompare(b.date));
  const mean = (arr) =>
    Math.round(arr.reduce((a, b) => a + b.value, 0) / arr.length);
  const weekday = (d) => new Date(d + "T00:00:00Z").getUTCDay();
  const flat = (v, reason) => ({ series: Array(days).fill(v), reason });
  if (!history.length)
    return flat(
      use,
      "Manual daily estimate. Import dated readings to check forecast accuracy.",
    );
  if (!samples.length)
    return flat(
      use,
      "No readings before this start date. Using manual demand.",
    );
  const n = samples.length;
  if (n < 28)
    return flat(
      mean(samples),
      n + " prior readings. Using their average until 28 days are available.",
    );
  function fit(data) {
    const recent = data.slice(-56),
      week = Array.from({ length: 7 }, (_, i) =>
        recent.filter((r) => weekday(r.date) === i),
      );
    const avg = mean(recent);
    return [
      () => avg,
      () => mean(recent.slice(-7)),
      (d) => (week[d].length >= 2 ? mean(week[d]) : avg),
    ];
  }
  const test = samples.slice(-Math.min(14, Math.floor(n / 4))),
    train = samples.slice(0, -test.length);
  const scores = fit(train).map(
    (fn) =>
      test.reduce((s, r) => s + Math.abs(fn(weekday(r.date)) - r.value), 0) /
      test.length,
  );
  const index = scores.indexOf(Math.min(...scores)),
    predict = fit(samples)[index];
  const series = Array.from({ length: days }, (_, i) =>
    predict((weekday(start) + i) % 7),
  );
  return {
    series,
    index,
    error: Math.round(scores[index]),
    reason:
      ["Recent average", "Last seven readings", "Weekday pattern"][index] +
      " selected from three models using " +
      n +
      " earlier readings. Mean absolute error on the last " +
      test.length +
      " held-out readings was " +
      Math.round(scores[index]).toLocaleString("en-IN") +
      " L/day versus " +
      Math.round(scores[0]).toLocaleString("en-IN") +
      " L/day for the average. This comparison selects the model, not a guarantee of future accuracy.",
  };
}
if (typeof module !== "undefined")
  module.exports = Object.assign(forecast, { demandProfile });
