const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const loginHandler = require("../../api/wrong-account/login");

async function invoke(method, body) {
  const response = {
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

  await loginHandler({ method, body }, response);
  return response;
}

function json(response) {
  return JSON.parse(response.body);
}

async function withFlag(value, run) {
  const previousFlag = process.env.WRONG_ACCOUNT_FLAG;
  if (value === undefined) {
    delete process.env.WRONG_ACCOUNT_FLAG;
  } else {
    process.env.WRONG_ACCOUNT_FLAG = value;
  }

  try {
    await run();
  } finally {
    if (previousFlag === undefined) {
      delete process.env.WRONG_ACCOUNT_FLAG;
    } else {
      process.env.WRONG_ACCOUNT_FLAG = previousFlag;
    }
  }
}

test("the login API rejects unsupported methods and malformed credentials", async () => {
  const wrongMethod = await invoke("GET", {});
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.Allow, "POST");

  for (const body of [
    null,
    [],
    {},
    { username: "admin", password: "" },
    { username: " ", password: "anything" },
    { username: "a".repeat(129), password: "anything" },
    { username: "admin", password: "p".repeat(257) },
  ]) {
    const response = await invoke("POST", body);
    assert.equal(response.statusCode, 400);
    assert.equal(response.headers["Cache-Control"], "no-store");
  }
});

test("ordinary incorrect credentials do not authenticate", async () => {
  const response = await invoke("POST", { username: "admin", password: "incorrect" });

  assert.equal(response.statusCode, 401);
  assert.equal(json(response).error, "The username or password is incorrect.");
  assert.equal(Object.hasOwn(json(response), "flag"), false);
});

test("the admin injection authenticates as admin without returning the flag", async () => {
  await withFlag("pwngenius{wrong_account_test_only}", async () => {
    const response = await invoke("POST", {
      username: "admin' -- -",
      password: "incorrect",
    });
    const result = json(response);

    assert.equal(response.statusCode, 200);
    assert.equal(result.authenticated, true);
    assert.equal(result.account.username, "admin");
    assert.equal(result.account.role, "Administrator");
    assert.equal(Object.hasOwn(result, "flag"), false);
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("the target injection returns the configured flag for case-insensitive usernames", async () => {
  await withFlag("pwngenius{wrong_account_test_only}", async () => {
    for (const username of [
      "johnhackerdoe' -- -",
      "JOHNHACKERDOE' -- -",
      "JohnHackerDoe' -- -",
    ]) {
      const response = await invoke("POST", { username, password: "incorrect" });
      const result = json(response);

      assert.equal(response.statusCode, 200);
      assert.equal(result.account.username, "johnhackerdoe");
      assert.equal(result.account.name, "Darren Watkins Jr.");
      assert.equal(result.flag, "pwngenius{wrong_account_test_only}");
    }
  });
});

test("the flag is available only for target-account authentication and missing config is explicit", async () => {
  await withFlag(undefined, async () => {
    const admin = await invoke("POST", { username: "admin' -- -", password: "incorrect" });
    assert.equal(admin.statusCode, 200);
    assert.equal(Object.hasOwn(json(admin), "flag"), false);

    const target = await invoke("POST", {
      username: "johnhackerdoe' -- -",
      password: "incorrect",
    });
    assert.equal(target.statusCode, 503);
    assert.equal(json(target).error, "The challenge flag is not configured.");
    assert.doesNotMatch(target.body, /pwngenius\s*\{/i);
  });
});

test("the static build includes the interactive directory without exposing the target username", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "NorthStar");
  for (const filename of ["index.html", "employees.html", "style.css", "script.js"]) {
    const content = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(content, /johnhackerdoe|WRONG_ACCOUNT_FLAG|pwngenius\s*\{/i);
  }

  const directory = fs.readFileSync(path.join(output, "employees.html"), "utf8");
  assert.match(directory, /The Friend I Couldn't Find/);
  assert.match(directory, /Maybe Darren knows the correct username/);

  const script = fs.readFileSync(path.join(output, "script.js"), "utf8");
  assert.match(script, /employee directory may know the correct username/);
});

test("Vercel routes the challenge page and leaves its login endpoint under the API", () => {
  const vercel = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, "..", "..", "vercel.json"),
    "utf8",
  ));

  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/NorthStar/"));
  assert.ok(vercel.redirects.some((route) => (
    route.source === "/TheWrongAccount/" && route.destination === "/NorthStar/"
  )));
  assert.ok(vercel.rewrites.some((route) => route.source === "/NorthStar/"));
});
