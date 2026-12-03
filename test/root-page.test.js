const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");

test("the domain root is not the Lost Signal challenge", () => {
  const homepage = fs.readFileSync(path.join(root, "dist", "index.html"), "utf8");
  const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  const rootRewrite = vercel.rewrites.find((route) => route.source === "/");

  assert.match(homepage, /No challenges here\./);
  assert.doesNotMatch(homepage, /The Lost Signal/);
  assert.equal(rootRewrite.destination, "/index.html");
});
