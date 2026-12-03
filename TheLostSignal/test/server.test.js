const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { createServer, readConfig } = require("../server");
const vercelHandler = require("../../api/challenge");

const secretPath = "test-only-path-6d91a8f4";
const flag = "Pwngenius{test_flag}";
const server = createServer({ secretPath, flag });
let baseUrl;

test("startup requires both server-side challenge secrets", () => {
  assert.throws(
    () => readConfig({ LOST_SIGNAL_PATH: secretPath }),
    /LOST_SIGNAL_FLAG must be set/,
  );
  assert.throws(
    () => readConfig({ LOST_SIGNAL_FLAG: flag }),
    /LOST_SIGNAL_PATH must be set/,
  );
  assert.deepEqual(readConfig({ LOST_SIGNAL_PATH: secretPath, LOST_SIGNAL_FLAG: flag }), {
    secretPath,
    flag,
  });
});

test("Vercel function preserves the redirect and direct flag responses", () => {
  const previousFlag = process.env.LOST_SIGNAL_FLAG;
  const previousPath = process.env.LOST_SIGNAL_PATH;
  process.env.LOST_SIGNAL_FLAG = flag;
  process.env.LOST_SIGNAL_PATH = secretPath;

  const invoke = (query, headers = {}) => {
    const response = {
      statusCode: 0,
      headers: {},
      body: "",
      writeHead(statusCode, responseHeaders) {
        this.statusCode = statusCode;
        this.headers = responseHeaders;
      },
      end(body = "") {
        this.body = body.toString();
      },
    };

    vercelHandler({ method: "GET", query, headers }, response);
    return response;
  };

  try {
    const redirect = invoke({ route: "get-flag" });
    assert.equal(redirect.statusCode, 302);
    assert.equal(redirect.headers.Location, `/TheLostSignal/hidden/access/${secretPath}`);

    const direct = invoke({ route: "hidden", secret: secretPath });
    assert.equal(direct.statusCode, 200);
    assert.equal(direct.body, flag);
  } finally {
    if (previousFlag === undefined) {
      delete process.env.LOST_SIGNAL_FLAG;
    } else {
      process.env.LOST_SIGNAL_FLAG = previousFlag;
    }

    if (previousPath === undefined) {
      delete process.env.LOST_SIGNAL_PATH;
    } else {
      process.env.LOST_SIGNAL_PATH = previousPath;
    }
  }
});

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("landing page is served without disclosing the hidden path or flag", async () => {
  const response = await fetch(`${baseUrl}/TheLostSignal`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /The Lost Signal/);
  assert.match(html, /action="\/TheLostSignal\/get-flag" method="get"/);
  assert.doesNotMatch(html, new RegExp(secretPath));
  assert.doesNotMatch(html, new RegExp(flag));
});

test("responsive stylesheet is served without disclosing challenge secrets", async () => {
  const response = await fetch(`${baseUrl}/TheLostSignal/styles.css`);
  const css = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/css/);
  assert.match(css, /@media \(max-width: 540px\)/);
  assert.doesNotMatch(css, new RegExp(secretPath));
  assert.doesNotMatch(css, new RegExp(flag));
});

test("redirect chain reaches the decoy, while direct access returns the flag", async () => {
  const initial = await fetch(`${baseUrl}/TheLostSignal/get-flag`, { redirect: "manual" });

  assert.equal(initial.status, 302);
  assert.equal(initial.headers.get("location"), `/TheLostSignal/hidden/access/${secretPath}`);

  const cookie = initial.headers.get("set-cookie").split(";", 1)[0];
  const chained = await fetch(new URL(initial.headers.get("location"), baseUrl), {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  assert.equal(chained.status, 302);
  assert.equal(chained.headers.get("location"), "/TheLostSignal/not-here");

  const decoy = await fetch(new URL(chained.headers.get("location"), baseUrl));
  const decoyHtml = await decoy.text();
  assert.equal(decoy.status, 200);
  assert.match(decoyHtml, /Congratulations!/);
  assert.match(decoyHtml, /The flag is not here\./);
  assert.match(decoyHtml, /You were looking in the wrong place\./);
  assert.doesNotMatch(decoyHtml, new RegExp(flag));

  const direct = await fetch(`${baseUrl}${initial.headers.get("location")}`);
  assert.equal(direct.status, 200);
  assert.equal(await direct.text(), flag);
});

test("legacy root routes remain available", async () => {
  const response = await fetch(`${baseUrl}/get-flag`, { redirect: "manual" });

  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), `/hidden/access/${secretPath}`);
});
