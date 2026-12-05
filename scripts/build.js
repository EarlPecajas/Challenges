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
  "HOA": [
    "index.html",
    "homeowners.html",
    "about.html",
    "style.css",
  ],
  "CookieMonster": [
    "index.html",
    "style.css",
    "script.js",
  ],
  "TheForgottenDraft": [
    "index.html",
    "style.css",
    "script.js",
  ],
  "NorthStar": [
    "index.html",
    "employees.html",
    "style.css",
    "script.js",
  ],
  "Arcade": [
    "index.html",
    "style.css",
    "script.js",
  ],
  "NOVA": [
    "index.html",
    "style.css",
    "script.js",
  ],
  "TheProxyKnows": [
    "index.html",
    "style.css",
    "script.js",
  ],
};

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(path.join(root, "index.html"), path.join(output, "index.html"));

function copyChallengeFiles(challenge, sourceDirectory, files) {
  const outputDirectory = path.join(output, challenge);
  fs.mkdirSync(outputDirectory, { recursive: true });

  for (const file of files) {
    const sourceFile = path.join(sourceDirectory, file);
    const outputFile = path.join(outputDirectory, path.basename(file));
    fs.copyFileSync(sourceFile, outputFile);
  }
}

for (const [challenge, files] of Object.entries(challengeFiles)) {
  copyChallengeFiles(challenge, path.join(root, challenge), files);
}

const hoaSource = path.join(root, "HOA");
const hoaOutput = path.join(output, "HOA");
const hoaOwners = JSON.parse(fs.readFileSync(path.join(hoaSource, "owners.json"), "utf8"));
const expectedHouseNumbers = Array.from({ length: 30 }, (_, index) => index + 1)
  .filter((houseNumber) => houseNumber !== 23);
const actualHouseNumbers = hoaOwners.map((owner) => owner.houseNumber);

if (JSON.stringify(actualHouseNumbers) !== JSON.stringify(expectedHouseNumbers)) {
  throw new Error("The HOA directory must contain houses 1-30, excluding House23.");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

const homeownerCards = hoaOwners.map((owner) => `
        <a class="homeowner-card" href="House${owner.houseNumber}">
          <h2>${escapeHtml(owner.name)}</h2>
          <p>${escapeHtml(owner.homeType)}</p>
          <span class="card-arrow" aria-hidden="true">&rarr;</span>
        </a>`).join("");
const homeownersTemplate = fs.readFileSync(path.join(hoaSource, "homeowners.html"), "utf8");
const cardPlaceholder = "<!-- OWNER_CARDS -->";

if (!homeownersTemplate.includes(cardPlaceholder)) {
  throw new Error("The HOA homeowners page is missing its card placeholder.");
}

fs.writeFileSync(
  path.join(hoaOutput, "homeowners.html"),
  homeownersTemplate.replace(cardPlaceholder, homeownerCards),
);

const houseTemplate = fs.readFileSync(path.join(hoaSource, "house-template.html"), "utf8");
for (const owner of hoaOwners) {
  const fields = {
    NAME: owner.name,
    HOME_TYPE: owner.homeType,
    YEAR_BUILT: owner.yearBuilt,
    BIO: owner.bio,
    FAVORITE: owner.favorite,
  };
  const housePage = houseTemplate.replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, key) => {
    if (!(key in fields)) {
      throw new Error(`Unknown HOA house template field: ${key}`);
    }

    return escapeHtml(fields[key]);
  });

  fs.writeFileSync(path.join(hoaOutput, `House${owner.houseNumber}.html`), housePage);
}

fs.copyFileSync(
  path.join(hoaSource, "house23.html"),
  path.join(hoaOutput, "House23.html"),
);

console.log(`Built challenge assets into ${path.relative(root, output)}.`);
