const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const flagHandler = require("../../api/santas-flag");

function invoke(method) {
  const response = {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = "") {
      this.body = body.toString();
    },
  };

  flagHandler({ method }, response);
  return response;
}

test("flag endpoint only accepts POST and reads its value from the environment", () => {
  const previousFlag = process.env.SANTAS_UNTOUCHABLE_GIFT_FLAG;
  const testFlag = "pwngenius{test_only_flag}";
  process.env.SANTAS_UNTOUCHABLE_GIFT_FLAG = testFlag;

  try {
    const getResponse = invoke("GET");
    assert.equal(getResponse.statusCode, 405);
    assert.equal(getResponse.body.includes(testFlag), false);

    const postResponse = invoke("POST");
    assert.equal(postResponse.statusCode, 200);
    assert.equal(JSON.parse(postResponse.body).flag, testFlag);
    assert.equal(postResponse.headers["Cache-Control"], "no-store");
  } finally {
    if (previousFlag === undefined) {
      delete process.env.SANTAS_UNTOUCHABLE_GIFT_FLAG;
    } else {
      process.env.SANTAS_UNTOUCHABLE_GIFT_FLAG = previousFlag;
    }
  }
});

test("the browser script does not contain a flag value", () => {
  const scriptPath = path.join(__dirname, "..", "script.js");
  const script = fs.readFileSync(scriptPath, "utf8");

  assert.doesNotMatch(script, /pwngenius\s*\{/i);
});
