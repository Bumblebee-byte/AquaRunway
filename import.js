function spreadsheet(data) {
  let bytes = 0;
  const files = fflate.unzipSync(data, {
    filter: (f) => {
      if (!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(f.name))
        return false;
      bytes += f.originalSize;
      if (bytes > 3000000) throw Error();
      return true;
    },
  });
  function xml(path, tag) {
    const raw = fflate.strFromU8(files[path]);
    if (/<!DOCTYPE/i.test(raw)) throw Error();
    return [
      ...new DOMParser()
        .parseFromString(raw, "application/xml")
        .querySelectorAll(tag),
    ];
  }
  const strings = files["xl/sharedStrings.xml"]
    ? xml("xl/sharedStrings.xml", "si").map((el) => el.textContent)
    : [];
  return xml("xl/worksheets/sheet1.xml", "row").map((row) =>
    [...row.querySelectorAll("c")].map((c) => {
      const value = c.querySelector("v,t")?.textContent ?? "";
      return c.getAttribute("t") === "s" ? strings[+value] : value;
    }),
  );
}
function usage(rows) {
  const header = rows.shift().map((v) => v.trim().toLowerCase());
  if (header[0] !== "date" || header[1] !== "litres" || !rows.length)
    throw Error();
  if (header.length !== 2 || rows.some((row) => row.length !== 2))
    throw Error();
  const dates = new Set(),
    values = [];
  for (let [d, v] of rows) {
    if (/^\d{5}$/.test(d))
      d = new Date((+d - 25569) * 86400000).toISOString().slice(0, 10);
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      new Date(d).toISOString().slice(0, 10) !== d ||
      dates.has(d) ||
      !/^\d+$/.test(v) ||
      +v > 1e8
    )
      throw Error();
    dates.add(d);
    values.push(+v);
  }
  const sorted = values.slice().sort((a, b) => a - b),
    median = sorted[Math.floor(values.length / 2)];
  const average = Math.round(values.reduce((s, v) => s + v, 0) / values.length);
  if (!average) throw Error();
  return {
    readings: [...dates].map((date, i) => ({ date, value: values[i] })),
    average,
    spikes: values.filter((v) => v > 1.5 * median).length,
  };
}
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 1000000) throw Error();
    const rows = /\.xlsx$/i.test(file.name)
      ? spreadsheet(new Uint8Array(await file.arrayBuffer()))
      : (await file.text())
          .trim()
          .split(/\r?\n/)
          .map((row) =>
            row.split(",").map((v) => v.trim().replace(/^"|"$/g, "")),
          );
    if (e.target.files[0] !== file) return;
    const { average, spikes, readings } = usage(rows);
    draftRows = readings;
    $("#source").textContent =
      readings.length + " readings loaded. Edit daily use to switch to manual.";
    $("#use").value = average;
    $("#message").textContent =
      rows.length +
      " days · " +
      num(average) +
      " L/day average. " +
      spikes +
      " days above 150% of median. Review before applying.";
  } catch {
    $("#message").textContent =
      "Check file (1 MB max), headers, unique dates and whole litres. Daily use unchanged.";
  }
};
