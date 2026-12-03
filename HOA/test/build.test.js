const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const outputDirectory = path.resolve(__dirname, "..", "..", "dist", "HOA");
const homepage = fs.readFileSync(path.join(outputDirectory, "homeowners.html"), "utf8");
const vercel = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "..", "..", "vercel.json"), "utf8"),
);

test("the public directory lists 29 homes and skips House23", () => {
  const cards = homepage.match(/class="homeowner-card"/g) || [];

  assert.equal(cards.length, 29);
  assert.match(homepage, /href="House30"/);
  assert.doesNotMatch(homepage, /href="House23"/);
  assert.doesNotMatch(homepage, /class="house-number"/);

  const aboutPage = fs.readFileSync(path.join(outputDirectory, "about.html"), "utf8");
  assert.doesNotMatch(aboutPage, /neighborhood map covers homes numbered 1 through 30/i);
});

test("every house route exists and House23 contains the hidden flag", () => {
  for (let houseNumber = 1; houseNumber <= 30; houseNumber += 1) {
    assert.equal(
      fs.existsSync(path.join(outputDirectory, `House${houseNumber}.html`)),
      true,
    );
  }

  const secretPage = fs.readFileSync(path.join(outputDirectory, "House23.html"), "utf8");
  assert.match(secretPage, /Hi, I am the secret homeowner!/);
  assert.match(secretPage, /pwngenius\{s3cr3t_h0m3_0wn3r_f0und\}/);

  const homeownerPage = fs.readFileSync(path.join(outputDirectory, "House1.html"), "utf8");
  assert.match(homeownerPage, /HOMEOWNER PROFILE/);
  assert.doesNotMatch(homeownerPage, /profile-number|HOME 1/i);
});

test("Vercel routes clean HOA pages and house URLs to their static files", () => {
  const rewrites = vercel.rewrites;

  assert.ok(rewrites.some((route) => route.source === "/HOA/"));
  assert.ok(rewrites.some((route) => route.source === "/HOA/homeowners"));
  assert.ok(rewrites.some((route) => route.source === "/HOA/about"));
  assert.ok(rewrites.some((route) => route.source === "/HOA/House:house"));
});
