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

async function withEnv(values, run) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await run();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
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

test("scores below the threshold are accepted without a flag", async () => {
  await withEnv({
    UNBEATABLE_HIGH_SCORE_FLAG: undefined,
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  }, async () => {
    const response = await invoke(submitHandler, "POST", { username: " Pilot ", score: 9999 });
    assert.equal(response.statusCode, 200);
    assert.equal(json(response).accepted, true);
    assert.equal(json(response).victory, false);
    assert.equal(json(response).score, 9999);
    assert.equal(json(response).entry.username, "Pilot");
    assert.equal(json(response).leaderboardSaved, false);
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("a qualifying score reports missing flag configuration without exposing a fallback", async () => {
  await withEnv({
    UNBEATABLE_HIGH_SCORE_FLAG: undefined,
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  }, async () => {
    const response = await invoke(submitHandler, "POST", { username: "Pilot", score: 10000 });
    assert.equal(response.statusCode, 503);
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("the threshold and higher scores return only the configured server flag", async () => {
  await withEnv({
    UNBEATABLE_HIGH_SCORE_FLAG: "pwngenius{test_only}",
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  }, async () => {
    for (const score of [10000, 12000]) {
      const response = await invoke(submitHandler, "POST", { username: "Pilot", score });
      assert.equal(response.statusCode, 200);
      assert.equal(json(response).victory, true);
      assert.equal(json(response).score, score);
      assert.equal(json(response).flag, "pwngenius{test_only}");
    }
  });
});

test("qualifying scores still return the flag when leaderboard storage is unavailable", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => { throw new Error("storage offline"); };
  await withEnv({
    UNBEATABLE_HIGH_SCORE_FLAG: "pwngenius{test_only}",
    UPSTASH_REDIS_REST_URL: "https://redis.example",
    UPSTASH_REDIS_REST_TOKEN: "test-token",
  }, async () => {
    try {
      const response = await invoke(submitHandler, "POST", { username: "Pilot", score: 10000 });
      assert.equal(response.statusCode, 200);
      assert.equal(json(response).flag, "pwngenius{test_only}");
      assert.equal(json(response).leaderboardSaved, false);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("leaderboard returns sample entries when persistent storage is not configured", async () => {
  await withEnv({
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  }, async () => {
    const response = await invoke(leaderboardHandler, "GET");
    assert.equal(response.statusCode, 200);
    assert.equal(json(response).entries.length, 10);
    assert.equal(json(response).entries[0].sample, true);
    assert.equal(json(response).storageConfigured, false);
  });
});

test("configured storage saves scores and returns them in the leaderboard", async () => {
  const originalFetch = global.fetch;
  const storedEntries = Array.from({ length: 12 }, (_, index) => JSON.stringify({
    id: `stored-${index}`,
    username: `PILOT_${index}`,
    score: 8500 - index * 500,
  }));
  global.fetch = async (_url, options) => {
    const [command, key, ...args] = JSON.parse(options.body);
    assert.equal(key, "pwngenius:the-unbeatable-high-score:scores");
    if (command === "ZADD") {
      storedEntries.push(args[1]);
      return { ok: true, json: async () => ({ result: 1 }) };
    }
    assert.equal(command, "ZREVRANGE");
    return { ok: true, json: async () => ({ result: storedEntries }) };
  };
  await withEnv({
    UNBEATABLE_HIGH_SCORE_FLAG: "pwngenius{test_only}",
    UPSTASH_REDIS_REST_URL: "https://redis.example",
    UPSTASH_REDIS_REST_TOKEN: "test-token",
  }, async () => {
    try {
      const submitted = await invoke(submitHandler, "POST", { username: "Pilot", score: 9000 });
      assert.equal(submitted.statusCode, 200);
      assert.equal(json(submitted).leaderboardSaved, true);

      const leaderboard = await invoke(leaderboardHandler, "GET");
      assert.equal(leaderboard.statusCode, 200);
      assert.equal(json(leaderboard).entries[0].username, "Pilot");
      assert.equal(json(leaderboard).entries[0].score, 9000);
      assert.equal(json(leaderboard).entries[0].sample, false);
      assert.equal(json(leaderboard).entries.length, 10);
      assert.equal(json(leaderboard).storageConfigured, true);
    } finally {
      global.fetch = originalFetch;
    }
  });
});

test("built challenge assets contain no flag or server environment variable", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "TheUnbeatableHighScore");
  for (const filename of ["index.html", "style.css", "script.js"]) {
    const content = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(content, /UNBEATABLE_HIGH_SCORE_FLAG|pwngenius\s*\{/i);
  }
  assert.match(fs.readFileSync(path.join(output, "script.js"), "utf8"), /body: JSON\.stringify\(\{ username: usernameInput\.value\.trim\(\), score \}\)/);
});

test("Vercel routes the challenge page and leaves its APIs under the API path", () => {
  const vercel = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, "..", "..", "vercel.json"),
    "utf8",
  ));
  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/TheUnbeatableHighScore/"));
  assert.ok(vercel.rewrites.some((route) => route.source === "/TheUnbeatableHighScore/"));
});
