const snapshots = new Map(),
  keys = Object.keys({ ...fields, ...scenario });
function capture() {
  return {
    version: 1,
    name: $("#label").textContent.trim(),
    start: iso(start),
    days,
    inputs: Object.fromEntries(keys.map((k) => [k, p[k]])),
    history: historyRows,
  };
}
function validatePlan(s) {
  const check = (ok) => {
    if (!ok) throw Error("Invalid plan");
  };
  const validDate = (v) =>
    typeof v === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    new Date(v).toISOString().slice(0, 10) === v;
  check(
    s.version === 1 &&
      typeof s.name === "string" &&
      s.name.trim() &&
      s.name.length <= 60 &&
      [7, 30, 90].includes(s.days) &&
      validDate(s.start) &&
      s.start >= "1900-01-01" &&
      s.start < "9999",
  );
  const inputs = {};
  for (const k of keys) {
    const v = s.inputs[k],
      min =
        k === "growth" ? -90 : ["capacity", "use", "size"].includes(k) ? 1 : 0;
    const max =
      {
        limit: 50,
        lead: 90,
        outage: 90,
        growth: 200,
        fee: 100000,
        price: 100000,
      }[k] ?? 1e8;
    check(Number.isInteger(v) && v >= min && v <= max);
    inputs[k] = v;
  }
  check(Math.max(inputs.stock, inputs.size, inputs.reserve) <= inputs.capacity);
  check(Array.isArray(s.history) && s.history.length <= 50000);
  const seen = new Set();
  const history = s.history.map(({ date, value }) => {
    check(
      validDate(date) &&
        !seen.has(date) &&
        Number.isInteger(value) &&
        value >= 0 &&
        value <= 1e8,
    );
    seen.add(date);
    return { date, value };
  });
  check(!history.length || history.some((r) => r.date < s.start));
  return {
    version: 1,
    name: s.name.trim(),
    start: s.start,
    days: s.days,
    inputs,
    history,
  };
}
function restore(s) {
  Object.assign(p, s.inputs);
  start = new Date(s.start + "T12:00:00");
  days = s.days;
  historyRows = s.history;
  $("#label").textContent = s.name;
  inputs("#scenario", scenario);
  $("#only").checked = false;
  $("#invalid").textContent = "";
  for (const b of $("#period").children)
    b.setAttribute("aria-pressed", parseInt(b.textContent) === days);
  draw();
  $("#overview").scrollIntoView();
}
function keep(s) {
  const key = JSON.stringify([s.start, s.days, s.name.toLowerCase()]);
  if (!snapshots.has(key) && snapshots.size >= 20)
    throw Error("Too many sites");
  const series = demandProfile(s.history, s.start, s.days, s.inputs.use).series;
  const f = forecast({ ...s.inputs, series }, s.days);
  snapshots.set(key, { s, f, key });
}
function portfolio() {
  const out = $("#portfolio");
  out.replaceChildren();
  const groups = Map.groupBy(
    [...snapshots.values()],
    ({ s }) => s.start + " · " + s.days + " days",
  );
  for (const [period, items] of groups) {
    const heading = document.createElement("h3");
    heading.textContent =
      period +
      " · " +
      rs(items.reduce((n, i) => n + i.f.cost, 0)) +
      " combined";
    out.append(heading);
    for (const { s, f, key } of items.sort(
      (a, b) => b.f.short - a.f.short || b.f.deficit - a.f.deficit,
    )) {
      const line = document.createElement("div"),
        text = document.createElement("span");
      line.className = "snapshot";
      text.textContent =
        s.name +
        " · " +
        rs(f.cost) +
        " · " +
        (f.short
          ? num(f.short) + " L short"
          : f.deficit
            ? "Reserve at risk"
            : "Demand covered") +
        (f.approx ? " · Approximate" : "");
      line.append(text);
      for (const [label, fn] of [
        ["Open", () => restore(s)],
        [
          "Remove",
          () => {
            snapshots.delete(key);
            portfolio();
          },
        ],
      ]) {
        const b = document.createElement("button");
        b.className = "link";
        b.textContent = label;
        b.onclick = fn;
        line.append(b);
      }
      out.append(line);
    }
  }
}
$("#siteLink").onclick = () => ($("#sites").open = true);
$("#pin").onclick = () => {
  try {
    keep(capture());
    portfolio();
    $("#feedback").textContent =
      "Kept in this tab. Matching site names and dates update the same snapshot.";
  } catch {
    $("#feedback").textContent = "Remove a snapshot before adding more.";
  }
};
$("#save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(capture())], { type: "application/json" }),
  );
  a.download = "water-plan-" + iso(start) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$("#load").onclick = () => $("#plans").click();
$("#plans").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  let failed = 0;
  for (const file of files.slice(0, 20)) {
    try {
      if (file.size > 3000000) throw Error();
      keep(validatePlan(JSON.parse(await file.text())));
    } catch {
      failed++;
    }
  }
  portfolio();
  $("#feedback").textContent =
    "Processed " +
    Math.min(files.length, 20) +
    " files. " +
    (failed + Math.max(0, files.length - 20)) +
    " skipped (invalid file or 20-plan limit). Open a snapshot to view it.";
};
