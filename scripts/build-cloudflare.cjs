const { writeFileSync } = require("node:fs");
const { resolve } = require("node:path");

const marker = String(Math.floor(Date.now() / 1000));
const releaseFile = resolve(__dirname, "../app-release.js");
writeFileSync(releaseFile, "self.espozaRelease = " + JSON.stringify(marker) + ";\n");
