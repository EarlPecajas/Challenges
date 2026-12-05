const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const previewHandler = require("../../api/challenges/the-proxy-knows/preview");

const TEST_FLAG = "pwngenius{proxy_test_flag}";
const TEST_INTERNAL_SECRET = "test-only-internal-secret";

function invoke(handler, method, body, headers = {}) {
  const response = {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, responseHeaders) {
      this.statusCode = statusCode;
      Object.assign(this.headers, responseHeaders);
    },
    end(bodyText = "") {
      this.body = bodyText.toString();
    },
  };
  handler({ method, body, headers }, response);
  return response;
}

function json(response) {
  return JSON.parse(response.body);
}

function withEnvironment(values, callback) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function preview(url, headers = {}) {
  return invoke(previewHandler, "POST", { url }, headers);
}

test("preview validates method, body, URL format, and URL scheme", () => {
  const wrongMethod = invoke(previewHandler, "GET", {});
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.Allow, "POST");

  for (const body of [null, {}, { url: "" }, { url: "x".repeat(2049) }]) {
    assert.equal(invoke(previewHandler, "POST", body).statusCode, 400);
  }
  assert.equal(invoke(previewHandler, "POST", "{").statusCode, 400);
  assert.equal(preview("not a URL").statusCode, 400);
  assert.equal(preview("file:///etc/passwd").statusCode, 400);
  assert.equal(preview("ftp://example.com/file").statusCode, 400);
  assert.equal(preview("http://user:pass@127.0.0.1:8080/internal/").statusCode, 400);
});

test("the normal preview flow returns a fixture without making external requests", () => {
  const response = preview("https://example.com/article");
  assert.equal(response.statusCode, 200);
  assert.equal(json(response).success, true);
  assert.equal(json(response).preview.title, "Example Domain");
  assert.match(json(response).preview.content, /illustrative examples/i);
  assert.equal(json(response).preview.url, "https://example.com/article");
});

test("same-site challenge URLs return page summaries without fetching other hosts", () => {
  const arcade = preview("https://ctf.example/Arcade/", { host: "ctf.example" });
  assert.equal(arcade.statusCode, 200);
  assert.equal(json(arcade).preview.title, "Shatterfield | PWNGENIUS ARCADE");
  assert.match(json(arcade).preview.description, /asteroid field/i);
  assert.match(json(arcade).preview.content, /"path": "\/Arcade\/"/);

  const localArcade = preview("http://127.0.0.1:4179/Arcade/", { host: "127.0.0.1:4179" });
  assert.equal(localArcade.statusCode, 200);
  assert.equal(json(localArcade).preview.title, "Shatterfield | PWNGENIUS ARCADE");

  const legacyRoute = preview("https://ctf.example/challenges/NOVA", { host: "ctf.example" });
  assert.equal(legacyRoute.statusCode, 200);
  assert.equal(json(legacyRoute).preview.title, "NOVA | PWNGENIUS");

  const wrongHost = preview("https://external.example/Arcade/", { host: "ctf.example" });
  assert.equal(wrongHost.statusCode, 502);
  assert.match(json(wrongHost).error, /arbitrary external sites are not fetched/i);

  const unknownRoute = preview("https://ctf.example/private/", { host: "ctf.example" });
  assert.equal(unknownRoute.statusCode, 502);
});

test("the simulated internal service exposes root, status, and robots through the preview route", () => {
  const root = preview("http://127.0.0.1:8080/internal/");
  assert.equal(root.statusCode, 200);
  assert.match(json(root).preview.content, /VECTOR INTERNAL OPERATIONS/);

  const status = preview("http://localhost:8080/internal/status");
  assert.equal(status.statusCode, 200);
  assert.match(json(status).preview.content, /healthy/);

  const robots = preview("http://vector.internal:8080/internal/robots");
  assert.equal(robots.statusCode, 200);
  assert.match(json(robots).preview.content, /Disallow: \/internal\/ops-backup/);

  const unknown = preview("http://127.0.0.1:8080/internal/unlisted");
  assert.equal(unknown.statusCode, 404);
  assert.match(json(unknown).preview.content, /Internal route not found/);
});

test("SSRF simulation reaches restricted admin and secret routes only with discovered credentials", () => {
  withEnvironment({
    INTERNAL_SECRET: TEST_INTERNAL_SECRET,
    PROXY_KNOWS_FLAG: TEST_FLAG,
  }, () => {
    const backup = preview("http://127.0.0.1:8080/internal/ops-backup");
    assert.equal(backup.statusCode, 200);
    assert.equal(JSON.parse(json(backup).preview.content).environment.INTERNAL_SECRET, TEST_INTERNAL_SECRET);

    const restrictedAdmin = preview("http://127.0.0.1:8080/internal/admin");
    assert.equal(restrictedAdmin.statusCode, 403);
    assert.match(json(restrictedAdmin).preview.content, /valid operations key/i);

    const adminWithoutKey = preview("http://127.0.0.1:8080/internal/admin?key=wrong");
    assert.equal(adminWithoutKey.statusCode, 403);

    const redacted = preview(
      `http://127.0.0.1:8080/internal/admin?KEY=${encodeURIComponent(TEST_INTERNAL_SECRET)}&Ticket=${"a".repeat(64)}`,
    );
    assert.equal(redacted.statusCode, 403);
    assert.equal(redacted.body.includes(TEST_INTERNAL_SECRET), false);
    assert.equal(redacted.body.includes("a".repeat(64)), false);

    const admin = preview(`http://127.0.0.1:8080/internal/admin?key=${encodeURIComponent(TEST_INTERNAL_SECRET)}`);
    assert.equal(admin.statusCode, 200);
    const adminContent = JSON.parse(json(admin).preview.content);
    assert.equal(adminContent.vault, "/internal/secret");
    assert.match(adminContent.vaultTicket, /^[0-9a-f]{64}$/);
    assert.equal(
      adminContent.vaultTicket,
      createHmac("sha256", TEST_FLAG).update("vector-internal-secret-vault-v1").digest("hex"),
    );
    assert.notEqual(
      adminContent.vaultTicket,
      createHmac("sha256", TEST_INTERNAL_SECRET).update("vector-internal-secret-vault-v1").digest("hex"),
    );

    const secretWithoutTicket = preview(`http://127.0.0.1:8080/internal/secret?key=${encodeURIComponent(TEST_INTERNAL_SECRET)}`);
    assert.equal(secretWithoutTicket.statusCode, 403);
    assert.equal(secretWithoutTicket.body.includes(TEST_FLAG), false);

    const secret = preview(
      `http://127.0.0.1:8080/internal/secret?key=${encodeURIComponent(TEST_INTERNAL_SECRET)}&ticket=${adminContent.vaultTicket}`,
    );
    assert.equal(secret.statusCode, 200);
    assert.equal(JSON.parse(json(secret).preview.content).flag, TEST_FLAG);
  });
});

test("unapproved destinations never initiate real network requests", () => {
  for (const url of [
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/internal/",
    "https://unknown.example/",
  ]) {
    const response = preview(url);
    assert.equal(response.statusCode, 502);
    assert.equal(json(response).preview, undefined);
    assert.match(json(response).error, /arbitrary external sites are not fetched/i);
  }

  assert.equal(preview("https://127.0.0.1:8080/internal/").statusCode, 400);
  assert.equal(preview("http://127.0.0.1:9000/internal/").statusCode, 502);
});

test("missing environment values return configuration errors without revealing secrets", () => {
  withEnvironment({ INTERNAL_SECRET: undefined, PROXY_KNOWS_FLAG: undefined }, () => {
    assert.equal(preview("http://127.0.0.1:8080/internal/ops-backup").statusCode, 503);
    assert.equal(preview("http://127.0.0.1:8080/internal/admin").statusCode, 503);
  });

  withEnvironment({ INTERNAL_SECRET: TEST_INTERNAL_SECRET, PROXY_KNOWS_FLAG: undefined }, () => {
    const response = preview(
      `http://127.0.0.1:8080/internal/secret?key=${encodeURIComponent(TEST_INTERNAL_SECRET)}&ticket=${"a".repeat(64)}`,
    );
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.includes(TEST_INTERNAL_SECRET), false);
  });
});

test("build, routes, and public assets include the challenge without exposing its secrets", () => {
  const root = path.resolve(__dirname, "..", "..");
  const output = path.join(root, "dist", "Vector");
  const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

  assert.ok(vercel.redirects.some((route) => (
    route.source === "/Vector" && route.destination === "/Vector/"
  )));
  assert.ok(vercel.redirects.some((route) => (
    route.source === "/TheProxyKnows" && route.destination === "/Vector/"
  )));
  assert.ok(vercel.rewrites.some((route) => (
    route.source === "/Vector/" && route.destination === "/Vector/index.html"
  )));
  assert.match(packageJson.scripts.test, /Vector\/test\/api\.test\.js/);
  assert.equal(fs.existsSync(path.join(output, "index.html")), true);
  assert.equal(fs.existsSync(path.join(root, "dist", "TheProxyKnows")), false);
  assert.equal(fs.existsSync(path.join(root, "dist", "internal")), false);
  assert.equal(fs.existsSync(path.join(root, "api", "challenges", "the-proxy-knows", "preview.js")), true);
  assert.equal(vercel.rewrites.some((route) => route.source.startsWith("/internal")), false);

  for (const filename of ["index.html", "style.css", "script.js"]) {
    const contents = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(contents, /PROXY_KNOWS_FLAG|INTERNAL_SECRET|\/internal\/|pwngenius\{/i);
  }

  const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
  assert.match(envExample, /PROXY_KNOWS_FLAG=pwngenius\{local_proxy_flag_placeholder\}/);
  assert.match(envExample, /INTERNAL_SECRET=replace-with-a-random-local-secret/);
  assert.equal(envExample.includes(TEST_FLAG), false);
  assert.equal(envExample.includes(TEST_INTERNAL_SECRET), false);

  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  assert.match(html, /VECTOR <span>LINK PREVIEW<\/span>/);
  assert.doesNotMatch(html, /northstar/i);
  assert.match(html, /another Pwngenius challenge/);
  assert.match(html, /External websites are not fetched/);

  const apiSource = fs.readFileSync(path.join(root, "api", "challenges", "the-proxy-knows", "preview.js"), "utf8");
  assert.doesNotMatch(apiSource, /\bfetch\s*\(|require\(["']node:https?["']\)/);
});
