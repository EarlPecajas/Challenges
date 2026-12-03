const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
const challengeFiles = {
  "TheLostSignal": [
    "public/index.html",
    "public/not-here.html",
    "public/styles.css",
  ],
  "SantasUntouchableGift": [
    "index.html",
    "style.css",
    "script.js",
  ],
};

fs.rmSync(output, { recursive: true, force: true });

for (const [challenge, files] of Object.entries(challengeFiles)) {
  const sourceDirectory = path.join(root, challenge);
  const outputDirectory = path.join(output, challenge);
  fs.mkdirSync(outputDirectory, { recursive: true });

  for (const file of files) {
    const sourceFile = path.join(sourceDirectory, file);
    const outputFile = path.join(outputDirectory, path.basename(file));
    fs.copyFileSync(sourceFile, outputFile);
  }
}

console.log(`Built challenge assets into ${path.relative(root, output)}.`);
