const $ = (s) => document.querySelector(s),
  num = (n) => n.toLocaleString("en-IN"),
  rs = (n) => "₹" + num(n);
const p = {
  stock: 72000,
  capacity: 100000,
  use: 18000,
  supply: 12000,
  reserve: 12000,
  size: 6000,
  price: 900,
  lead: 0,
  limit: 10,
  fee: 0,
  growth: 0,
  outage: 0,
};
let historyRows = [],
  draftRows = [];
let days = 30,
  result;
const fields = {
  stock: "Water now (L)",
  capacity: "Tank capacity (L)",
  use: "Daily use (L)",
  supply: "Daily inflow (L)",
  reserve: "Target reserve (L)",
  size: "Tanker load (L)",
  price: "Price per trip (₹)",
  limit: "Max trips per day",
  lead: "Booking notice (days)",
  fee: "Fee per delivery day (₹)",
};
const scenario = { growth: "Demand change (%)", outage: "Days without inflow" };
function inputs(target, labels) {
  $(target).innerHTML = Object.entries(labels)
    .map(
      ([k, v]) =>
        `<label>${v}<input type="number" required min="${k === "growth" ? -90 : ["capacity", "size", "use"].includes(k) ? 1 : 0}" max="${k === "limit" ? 50 : k === "lead" ? 90 : k === "fee" ? 100000 : k === "growth" ? 200 : k === "outage" ? 90 : k === "price" ? 100000 : 100000000}" id="${k}" value="${p[k]}"></label>`,
    )
    .join("");
}
inputs("#scenario", scenario);
let start = new Date();
start.setHours(12, 0, 0, 0);
const iso = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const date = (i, full = false) => {
  let d = new Date(start);
  d.setDate(d.getDate() + i - 1);
  return full
    ? iso(d)
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
function chart() {
  const w = Math.max(260, $("#chart").clientWidth),
    h = 170,
    x = (i) => 48 + ((w - 72) * i) / days,
    y = (v) => 12 + h * (1 - v / p.capacity);
  const line = (key, color, dash) =>
    '<polyline fill="none" stroke="' +
    color +
    '" stroke-width="2.5" stroke-dasharray="' +
    dash +
    '" points="' +
    [p.stock, ...result.rows.map((r) => r[key])]
      .map((v, i) => x(i) + "," + y(v))
      .join(" ") +
    '"/>';
  $("#chart").innerHTML =
    `<svg viewBox="0 0 ${w} 214" width="100%" role="img" aria-label="Projected closing stock in litres"><g font-size="11" fill="#636870">${[0, 0.5, 1].map((f) => `<text y="${y(f * p.capacity) + 4}">${Intl.NumberFormat("en", { notation: "compact" }).format(f * p.capacity)} L</text><path stroke="#e6e9ec" d="M48 ${y(f * p.capacity)}H${w - 24}"/>`).join("")}${[0, Math.ceil(days / 2), days].map((i) => `<text text-anchor="middle" x="${x(i)}" y="207">${i ? date(i) : "Start"}</text>`).join("")}</g>${line("level", "#0071e3", "none")}${line("base", "#79818c", "5 5")}</svg>`;
}
Object.assign(p, { altSize: 10000, altPrice: 1400 });
inputs("#quote", { altSize: "Other load (L)", altPrice: "Other price (₹)" });
function compare() {
  const size = +$("#altSize").value,
    price = +$("#altPrice").value;
  const out = $("#difference");
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > p.capacity ||
    !$("#altPrice").validity.valid ||
    price > 100000
  ) {
    out.textContent =
      "Check the price and load. Each load must fit in the tank.";
    return;
  }
  const alt = forecast({ ...p, size, price }, days);
  const risk = (r) => r.rows.some((day) => day.gap || day.level < p.reserve);
  const delta = alt.cost - result.cost;
  out.textContent =
    (alt.approx ? "Approximate · " : "") +
    alt.total +
    " trips · " +
    rs(alt.cost) +
    " for " +
    days +
    " days. " +
    (risk(alt)
      ? "Other quote cannot meet demand or reserve."
      : risk(result)
        ? "Only the other quote meets the target."
        : delta === 0
          ? "Same total cost."
          : rs(Math.abs(delta)) +
            (delta < 0 ? " less" : " more") +
            " than the current plan.");
}
$("#quote").oninput = compare;
function filterRows() {
  const rows = [...document.querySelectorAll("tbody tr")];
  rows.forEach((tr, i) => {
    const r = result.rows[i];
    tr.hidden =
      $("#only").checked && !r.trips && !r.gap && r.level >= p.reserve;
  });
  if (rows.every((tr) => tr.hidden))
    $("#note").textContent += " No deliveries or risks in this period.";
}
$("#only").onchange = draw;
function draw() {
  const profile = demandProfile(historyRows, iso(start), days, p.use);
  p.series = profile.series;
  result = forecast(p, days);
  $("#accuracy").textContent = profile.reason;
  // Replay the booked schedule, without buying additional water.
  let remaining = p.stock,
    missed = 0,
    firstRisk = null;
  for (const r of result.rows) {
    remaining =
      Math.min(p.capacity, remaining + r.supply) +
      r.trips * p.size -
      Math.ceil((r.use * 11) / 10);
    if (remaining < p.reserve && !firstRisk) firstRisk = r.day;
    missed += Math.max(0, -remaining);
    remaining = Math.max(0, remaining);
  }
  $("#stress").textContent =
    "If demand rises another 10% with the same bookings, " +
    (missed
      ? num(missed) + " L would go unmet."
      : firstRisk
        ? "demand is covered but the reserve is at risk."
        : "demand and reserve are covered.") +
    (firstRisk
      ? " First reserve breach on " + date(firstRisk, true) + "."
      : "");
  const totalUse = result.rows.reduce((sum, r) => sum + r.use, 0);
  const due = result.rows.find((r) => r.orderDay);
  $("#decision").textContent =
    (due
      ? "Book by " + date(due.orderDay) + " for " + date(due.day) + ". "
      : "") +
    (result.approx ? "Large search space. This schedule is approximate." : "");
  compare();
  const { rows, total, cost, empty, demand, short } = result,
    first = rows.find((r) => r.trips),
    pct = Math.round((p.stock / p.capacity) * 100);
  $("#active").textContent =
    p.growth || p.outage
      ? "Scenario active · " +
        p.growth +
        "% demand change · " +
        p.outage +
        " days without inflow"
      : "";
  $("#gauge").innerHTML =
    `<svg viewBox="0 0 200 200" role="img" aria-label="${pct}% full"><circle cx="100" cy="100" r="92" stroke="#e8f2ff" stroke-width="13" fill="#f6faff"/><circle cx="100" cy="100" r="92" stroke="#0071e3" stroke-width="13" fill="none" pathLength="100" stroke-dasharray="${pct} 100" stroke-linecap="${pct ? "round" : "butt"}" transform="rotate(-90 100 100)"/><text x="100" y="101" text-anchor="middle" font-weight="600" font-size="43">${pct}%</text><text x="100" y="127" text-anchor="middle" fill="#4c6174" font-size="15">${num(p.stock)} L left</text></svg>`;
  $("#run").textContent =
    empty === null
      ? "Over " + days + " days"
      : empty === 0
        ? "Empty now"
        : "Empty by " + date(empty);
  const low = rows.filter((r) => r.level < p.reserve || r.gap);
  $("#warning").textContent = low.length
    ? "Plan needs attention · " +
      low.length +
      " days below reserve or short of water, starting " +
      date(low[0].day) +
      ". Check booking notice, trip limits and space for full loads."
    : "";
  $("#action").textContent = short
    ? "Shortfall of " +
      num(short) +
      " L in this plan. Review storage and demand."
    : low.length
      ? "Reserve at risk from " +
        date(low[0].day) +
        ". Check the delivery plan."
      : first
        ? "Arrange " +
          num(first.trips) +
          " tanker " +
          (first.trips === 1 ? "trip" : "trips") +
          " for " +
          date(first.day) +
          " to protect your reserve."
        : "No tanker trips needed in this period.";
  $("#metrics").innerHTML = [
    ["Water needed", num(totalUse) + " L"],
    ["Tanker trips", num(total)],
    ["Estimated cost", rs(cost)],
  ]
    .map(
      ([k, v]) =>
        "<div><small>" + k + "</small><strong>" + v + "</strong></div>",
    )
    .join("");
  chart();
  $("#note").textContent =
    "Full loads of " +
    num(p.size) +
    " L at " +
    rs(p.price) +
    " per trip plus " +
    rs(p.fee) +
    " per delivery day. " +
    days +
    " days from " +
    date(1, true) +
    ".";
  $("tbody").innerHTML = rows
    .map(
      (r) =>
        "<tr><td>" +
        date(r.day) +
        "</td><td>" +
        (r.orderDay ? date(r.orderDay) : "—") +
        "</td><td>" +
        num(r.use) +
        " L" +
        "</td><td>" +
        r.trips +
        "</td><td>" +
        num(r.level) +
        " L</td><td>" +
        (r.gap
          ? num(r.gap) + " L short"
          : r.level < p.reserve
            ? "Low reserve"
            : "—") +
        "</td><td>" +
        rs(r.dailyCost) +
        "</td></tr>",
    )
    .join("");
  filterRows();
  $("#method").textContent =
    "Daily estimate for " +
    days +
    " days from " +
    date(1, true) +
    ". Starting with " +
    num(p.stock) +
    " L of " +
    num(p.capacity) +
    " L. Daily inflow of " +
    num(p.supply) +
    " L after " +
    p.outage +
    " outage days, then full loads and daily demand averaging " +
    num(Math.round(totalUse / days)) +
    " L (" +
    p.growth +
    "% adjustment). Target closing reserve is " +
    num(p.reserve) +
    " L. Up to " +
    p.limit +
    " trips/day with " +
    p.lead +
    " days’ notice. We minimise unmet litres, then cumulative reserve deficits, then cost. No orders are placed.";
}
$("#period").onclick = (e) => {
  if (e.target.tagName === "BUTTON") {
    days = parseInt(e.target.textContent);
    for (const b of $("#period").children)
      b.setAttribute("aria-pressed", b === e.target);
    draw();
  }
};
$("#scenario").oninput = () => {
  for (const k in scenario)
    if (!$("#" + k).validity.valid) {
      $("#invalid").textContent =
        "Enter a demand change from −90 to 200% and an outage of 0–90 days. Showing last valid forecast.";
      return;
    }
  $("#invalid").textContent = "";
  for (const k in scenario) p[k] = Number($("#" + k).value);
  draw();
};
$("#reset").onclick = () => {
  $("#invalid").textContent = "";
  p.growth = p.outage = 0;
  inputs("#scenario", scenario);
  draw();
};
$("#edit").onclick = () => {
  draftRows = historyRows;
  inputs("#fields", fields);
  $("#use").oninput = () => {
    draftRows = [];
    $("#source").textContent = "Manual estimate selected.";
    $("#message").textContent = "";
  };
  $("#source").textContent = draftRows.length
    ? draftRows.length + " readings active. Edit daily use to switch to manual."
    : "";
  $("#start").value = iso(start);
  $("#site").value = $("#label").textContent;
  $("#message").textContent = "";
  $("#file").value = "";
  $("dialog").showModal();
};
$("#close").onclick = () => $("dialog").close();
$("form").onsubmit = (e) => {
  e.preventDefault();
  if (!$("#site").value.trim()) return alert("Enter the site name.");
  for (const k of ["stock", "reserve", "size"])
    if (+$("#" + k).value > +$("#capacity").value)
      return alert(fields[k] + " exceeds capacity.");
  if (draftRows.length && !draftRows.some((r) => r.date < $("#start").value))
    return alert(
      "Choose a start date after the earliest reading, or enter manual daily use.",
    );
  historyRows = draftRows;
  start = new Date($("#start").value + "T12:00:00");
  for (const k in fields) p[k] = +$("#" + k).value;
  $("#label").textContent = $("#site").value;
  $("dialog").close();
  draw();
};
$("#print").onclick = () => window.print();
let wasOpen, filtered;
window.onbeforeprint = () => {
  filtered = $("#only").checked;
  $("#only").checked = false;
  draw();
  wasOpen = $("#about").open;
  $("#about").open = true;
  chart();
};
window.onafterprint = () => {
  $("#about").open = wasOpen;
  $("#only").checked = filtered;
  draw();
};
$("#schedule").onclick = () => $("#plan").scrollIntoView();
$("#export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "Date,Inflow L,Demand L,Trips,Cost INR,Stock L,Unmet L,Stock without deliveries L,Book by,Reserve deficit L\n" +
          result.rows
            .map((r) =>
              [
                date(r.day, true),
                r.supply,
                r.use,
                r.trips,
                r.dailyCost,
                r.level,
                r.gap,
                r.base,
                r.orderDay ? date(r.orderDay, true) : "",
                Math.max(0, p.reserve - r.level),
              ].join(","),
            )
            .join("\n"),
      ],
      { type: "text/csv" },
    ),
  );
  a.download = "water-plan.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
window.onresize = chart;
draw();
