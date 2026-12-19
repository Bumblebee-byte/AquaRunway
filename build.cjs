const fs = require("node:fs");
fs.mkdirSync("public", { recursive: true });
for (const file of [
  "index.html", "style.css", "app.js", "model.js", "sites.js", "import.js",
  "fflate.js", "fflate.LICENSE", "weekly.csv", "example.csv"
]) fs.copyFileSync(file, "public/" + file);
