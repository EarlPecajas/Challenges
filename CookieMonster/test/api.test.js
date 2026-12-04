const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const handler = require("../../api/cookie-monster");

function invoke(method, action, cookie) {
  const response = {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      Object.assign(this.headers, headers);
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body = "") {
      this.body = body.toString();
    },
  };
  const headers = {};
  if (cookie) {
    headers.cookie = cookie;
  }

  handler({ method, query: { action }, headers }, response);
  return response;
}

function cookieFrom(response) {
  return response.headers["Set-Cookie"].split(";", 1)[0];
}

function tamperCookie(cookie, updates) {
  const [name, value] = cookie.split("=", 2);
  const session = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  const modified = Buffer.from(JSON.stringify({ ...session, ...updates }), "utf8")
    .toString("base64url");
  return `${name}=${modified}`;
}

test("guest session is issued, denied vault access, and accepts a forged VIP mix", () => {
  const previousFlag = process.env.COOKIE_MONSTER_FLAG;
  const testFlag = "pwngenius{cookie_monster_test_only}";
  process.env.COOKIE_MONSTER_FLAG = testFlag;

  try {
    const sessionResponse = invoke("GET", "session");
    assert.equal(sessionResponse.statusCode, 200);
    assert.match(sessionResponse.headers["Set-Cookie"], /^cm_session=[A-Za-z0-9_-]+;/);
    assert.doesNotMatch(sessionResponse.headers["Set-Cookie"], /HttpOnly/i);
    assert.equal(JSON.parse(sessionResponse.body).membership, "Regular Member");

    const cookie = cookieFrom(sessionResponse);
    const membership = invoke("GET", "membership", cookie);
    assert.equal(membership.statusCode, 200);
    assert.equal(JSON.parse(membership.body).membership, "Regular Member");
    assert.match(JSON.parse(membership.body).note, /mix/i);

    const deniedVault = invoke("POST", "vault", cookie);
    const deniedFlag = invoke("POST", "flag", cookie);
    assert.equal(deniedVault.statusCode, 403);
    assert.equal(deniedFlag.statusCode, 403);
    assert.equal(deniedFlag.body.includes(testFlag), false);

    const vipCookie = tamperCookie(cookie, { mix: "monster" });
    assert.equal(JSON.parse(invoke("GET", "session", vipCookie).body).membership, "VIP Member");
    assert.equal(invoke("POST", "vault", vipCookie).statusCode, 200);

    const flagResponse = invoke("POST", "flag", vipCookie);
    assert.equal(flagResponse.statusCode, 200);
    assert.equal(JSON.parse(flagResponse.body).flag, testFlag);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.COOKIE_MONSTER_FLAG;
    } else {
      process.env.COOKIE_MONSTER_FLAG = previousFlag;
    }
  }
});

test("protected requests reject missing and malformed club cards", () => {
  assert.equal(invoke("POST", "flag").statusCode, 401);
  assert.equal(invoke("POST", "vault", "cm_session=%%%").statusCode, 400);
  const invalidJson = Buffer.from("not a session", "utf8").toString("base64url");
  assert.equal(invoke("POST", "vault", `cm_session=${invalidJson}`).statusCode, 400);
});

test("missing flag configuration returns a server error only after VIP authorization", () => {
  const previousFlag = process.env.COOKIE_MONSTER_FLAG;
  delete process.env.COOKIE_MONSTER_FLAG;

  try {
    const vipCookie = tamperCookie(cookieFrom(invoke("GET", "session")), { mix: "monster" });
    const response = invoke("POST", "flag", vipCookie);
    assert.equal(response.statusCode, 500);
    assert.equal(JSON.parse(response.body).error, "The Cookie Vault is temporarily unavailable.");
  } finally {
    if (previousFlag !== undefined) {
      process.env.COOKIE_MONSTER_FLAG = previousFlag;
    }
  }
});

test("static challenge output contains no flag or example flag", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "CookieMonster");
  for (const filename of ["index.html", "style.css", "script.js"]) {
    const contents = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(contents, /pwngenius\s*\{/i);
  }
});

test("Vercel publishes the challenge under its expected alias and root API", () => {
  const vercel = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "..", "..", "vercel.json"), "utf8"),
  );
  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/CookieMonster/"));
  assert.ok(vercel.rewrites.some((route) => route.source === "/CookieMonster/"));
});
