const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const submitHandler = require("../../api/challenges/the-unbeatable-high-score/submit");
const leaderboardHandler = require("../../api/challenges/the-unbeatable-high-score/leaderboard");

function makeResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      Object.assign(this.headers, headers);
    },
    end(body = "") {
      this.body = body.toString();
    },
  };
}

async function invoke(handler, method, body, headers = {}) {
  const response = makeResponse();
  await handler({ method, body, headers }, response);
  return response;
}

function json(response) {
  return JSON.parse(response.body);
}

async function withFlag(value, run) {
  const previousFlag = process.env.UNBEATABLE_HIGH_SCORE_FLAG;
  if (value === undefined) delete process.env.UNBEATABLE_HIGH_SCORE_FLAG;
  else process.env.UNBEATABLE_HIGH_SCORE_FLAG = value;
  try {
    await run();
  } finally {
    if (previousFlag === undefined) delete process.env.UNBEATABLE_HIGH_SCORE_FLAG;
    else process.env.UNBEATABLE_HIGH_SCORE_FLAG = previousFlag;
  }
}

test("submit validates method, body size, username, and integer scores", async () => {
  const wrongMethod = await invoke(submitHandler, "GET", {});
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.Allow, "POST");

  for (const body of [
    null,
    [],
    {},
    { username: "  ", score: 0 },
    { username: "x".repeat(25), score: 0 },
    { username: "Pilot", score: -1 },
    { username: "Pilot", score: 1.5 },
    { username: "Pilot", score: Number.MAX_SAFE_INTEGER + 1 },
    { username: "Pilot", score: 0, extra: "x".repeat(2049) },
  ]) {
    const response = await invoke(submitHandler, "POST", body);
    assert.equal(response.statusCode, 400);
  }

  const oversized = await invoke(submitHandler, "POST", "{}", { "content-length": "2049" });
  assert.equal(oversized.statusCode, 400);
});

test("scores below 1,000,000,000 are accepted without a flag", async () => {
  await withFlag(undefined, async () => {
    const response = await invoke(submitHandler, "POST", { username: " Pilot ", score: 999999999 });
    assert.equal(response.statusCode, 200);
    assert.equal(json(response).accepted, true);
    assert.equal(json(response).victory, false);
    assert.equal(json(response).score, 999999999);
    assert.deepEqual(json(response).entry, { username: "Pilot", score: 999999999 });
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("a score of 1,000,000,000 requires a configured server-side flag", async () => {
  await withFlag(undefined, async () => {
    const response = await invoke(submitHandler, "POST", { username: "Pilot", score: 1000000000 });
    assert.equal(response.statusCode, 503);
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("scores at or above 1,000,000,000 return the configured flag", async () => {
  await withFlag("pwngenius{test_only}", async () => {
    for (const score of [1000000000, 1200000000]) {
      const response = await invoke(submitHandler, "POST", { username: "Pilot", score });
      assert.equal(response.statusCode, 200);
      assert.equal(json(response).victory, true);
      assert.equal(json(response).score, score);
      assert.equal(json(response).flag, "pwngenius{test_only}");
      assert.deepEqual(json(response).entry, { username: "Pilot", score });
    }
  });
});

test("leaderboard is fixed while successful submissions return entries for the current page", async () => {
  const response = await invoke(leaderboardHandler, "GET");
  assert.equal(response.statusCode, 200);
  const entries = json(response).entries;
  assert.equal(entries.length, 10);
  assert.deepEqual(entries.map((entry) => entry.username), [
    "Nova Rios",
    "Miles Chen",
    "Ari Vega",
    "Rowan Pike",
    "Sloane Park",
    "Kai Bennett",
    "Zara Quinn",
    "Elliot Reyes",
    "Maya Stone",
    "Nico Solis",
  ]);
  assert.ok(entries.every((entry) => !/^PILOT_\d+$/i.test(entry.username)));
  assert.deepEqual(entries.map((entry) => entry.score), [
    999999999,
    9999,
    9120,
    8460,
    7735,
    6900,
    5840,
    4325,
    2990,
    1460,
  ]);
  assert.ok(entries.every((entry, index) => index === 0 || entries[index - 1].score > entry.score));
  assert.ok(entries.every((entry) => !("sample" in entry)));

  const afterSubmission = await invoke(submitHandler, "POST", { username: "Challenger", score: 50000 });
  assert.equal(afterSubmission.statusCode, 200);
  assert.deepEqual(json(afterSubmission).entry, { username: "Challenger", score: 50000 });
  assert.deepEqual(json(await invoke(leaderboardHandler, "GET")).entries, entries);
});

test("built arcade assets hide the flag and remove demo and coin copy", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "Arcade");
  for (const filename of ["index.html", "style.css", "script.js"]) {
    const content = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(content, /UNBEATABLE_HIGH_SCORE_FLAG|pwngenius\s*\{|DEMO SCORES|· DEMO/i);
  }
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  assert.match(html, /<title>Shatterfield \| PWNGENIUS ARCADE<\/title>/);
  assert.match(html, /<h1 id="page-title">SHATTER<span>FIELD<\/span><\/h1>/);
  assert.doesNotMatch(html, /INSERT COIN|<strong>99,999 PTS<\/strong>/);
  assert.match(html, /999,999,999 PTS/);
  assert.match(html, /id="score-value">0000000000<\/strong>/);
  const script = fs.readFileSync(path.join(output, "script.js"), "utf8");
  assert.match(script, /String\(score\)\.padStart\(10, "0"\)/);
  assert.match(script, /sessionEntries\.push/);
  assert.match(script, /renderCurrentLeaderboard\(\)/);
  assert.match(fs.readFileSync(path.join(output, "style.css"), "utf8"), /leaderboard-row\.session-entry/);
});

test("Vercel routes Arcade and preserves the old challenge URL", () => {
  const vercel = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, "..", "..", "vercel.json"),
    "utf8",
  ));
  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/Arcade/"));
  assert.ok(vercel.rewrites.some((route) => route.source === "/Arcade/"));
  assert.ok(vercel.redirects.some((route) => (
    route.source === "/TheUnbeatableHighScore"
    && route.destination === "/Arcade/"
  )));
});
