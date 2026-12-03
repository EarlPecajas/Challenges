const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const flagHandler = require("../../api/santas-flag");

function invoke(method, headers = {}) {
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

  flagHandler({ method, headers }, response);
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

    const mobileResponse = invoke("POST", {
      "sec-ch-ua-mobile": "?1",
      "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    });
    assert.equal(mobileResponse.statusCode, 403);
    assert.equal(JSON.parse(mobileResponse.body).error, "This challenge requires a desktop browser.");

    const postResponse = invoke("POST", {
      "sec-ch-ua-mobile": "?0",
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    });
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
