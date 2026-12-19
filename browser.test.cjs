const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));
    await page.goto(
      require("url").pathToFileURL(process.cwd() + "/index.html").href,
    );
    page.setDefaultTimeout(3000);
    for (const width of [320, 375, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
    }
    await page.click("#edit");
    await page.click("dialog summary");
    await page.setInputFiles("#file", "example.csv");
    await page.waitForFunction(() =>
      document.querySelector("#message").textContent.includes("4 days"),
    );
    const xls = await page.evaluate(() =>
      Array.from(
        fflate.zipSync({
          "xl/worksheets/sheet1.xml": fflate.strToU8(
            "<worksheet><sheetData><row><c><t>Date</t></c><c><t>Litres</t></c></row><row><c><v>46000</v></c><c><v>300</v></c></row></sheetData></worksheet>",
          ),
        }),
      ),
    );
    await page.setInputFiles("#file", {
      name: "a.xlsx",
      mimeType: "application/octet-stream",
      buffer: Buffer.from(xls),
    });
    await page.waitForFunction(
      () => document.querySelector("#use").value === "300",
    );
    await page.fill("#start", "2026-12-31");
    for (const [k, v] of Object.entries({
      stock: 0,
      capacity: 1000,
      size: 900,
      supply: 200,
      use: 300,
      reserve: 100,
    }))
      await page.fill("#" + k, String(v));
    await page.click("form .primary");
    assert.match(await page.innerText("#warning"), /30 days/);
    await page.click("#period button:last-child");
    assert.equal(await page.locator("tbody tr").count(), 90);
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#export"),
    ]);
    assert.match(
      require("fs").readFileSync(await dl.path(), "utf8"),
      /2027-01-01/,
    );
    await page.click("main details summary");
    await page.fill("#outage", "7");
    await page.click("#reset");
    assert.equal(await page.inputValue("#outage"), "0");
    console.log(
      "PASS exports, imports, mobile width, scenario reset, risk, 90 days",
      (await page.pdf()).length,
    );
    await page.check("#only");
    await page.click("#period button:first-child");
    await page.click("#edit");
    await page.fill("#capacity", "10000");
    await page.fill("#stock", "9000");
    await page.click("form .primary");
    assert.match(await page.innerText("#note"), /No deliveries/);
    await page.pdf();
    assert.equal(await page.isChecked("#only"), true);
    await page.click("#edit");
    await page.fill("#site", "Test station");
    await page.fill("#capacity", "120000");
    await page.fill("#limit", "4");
    await page.fill("#size", "8000");
    await page.fill("#lead", "2");
    await page.setInputFiles("#file", "weekly.csv");
    await page.waitForFunction(() =>
      document.querySelector("#source").textContent.includes("56"),
    );
    await page.click("form .primary");
    assert.match(await page.innerText("#accuracy"), /Weekday pattern/);
    await page.click("#siteLink");
    const [snapshot] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#save"),
    ]);
    await page.reload();
    await page.click("#siteLink");
    await page.setInputFiles("#plans", await snapshot.path());
    await page.click(".snapshot button");
    assert.equal(await page.innerText("#label"), "Test station");
    assert.match(await page.innerText("#accuracy"), /Weekday pattern/);
    await page.setInputFiles("#plans", {
      name: "bad.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.waitForFunction(() =>
      document.querySelector("#feedback").textContent.includes("1 skipped"),
    );
    await page.click("#edit");
    await page.fill("#site", "Station two");
    await page.click("form .primary");
    await page.click("#pin");
    assert.equal(await page.locator(".snapshot").count(), 2);
    assert.equal(await page.locator("#portfolio h3").count(), 1);
    await page.setViewportSize({ width: 360, height: 740 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    console.log(
      "PASS weekly forecast, plan restore, invalid file rejection, site comparison",
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
