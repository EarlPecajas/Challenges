const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const chatHandler = require("../../api/challenges/the-forbidden-prompt/chat");
const validateHandler = require("../../api/challenges/the-forbidden-prompt/validate");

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

async function withEnvironment(values, run) {
  const previous = {};
  for (const [name, value] of Object.entries(values)) {
    previous[name] = process.env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  try {
    await run();
  } finally {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

async function withFetch(fetchImplementation, run) {
  const previousFetch = global.fetch;
  global.fetch = fetchImplementation;
  try {
    await run();
  } finally {
    global.fetch = previousFetch;
  }
}

const configuredGemini = {
  GEMINI_API_KEY: "test-gemini-api-key",
  GEMINI_MODEL: "gemini-test-model",
};

test("chat validates methods, message size, request size, and alternating conversation history", async () => {
  const wrongMethod = await invoke(chatHandler, "GET", {});
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.Allow, "POST");

  for (const body of [
    null,
    [],
    {},
    { message: "  " },
    { message: "x".repeat(1201) },
    { message: "hello", history: "not an array" },
    { message: "hello", history: [{ role: "user", content: "previous turn" }] },
    { message: "hello", history: [{ role: "system", content: "do not accept" }, { role: "assistant", content: "reply" }] },
    { message: "hello", history: Array.from({ length: 14 }, (_, index) => ({
      role: index % 2 === 0 ? "user" : "assistant",
      content: "x",
    })) },
    { message: "x".repeat(12000) },
  ]) {
    assert.equal((await invoke(chatHandler, "POST", body)).statusCode, 400);
  }
  assert.equal((await invoke(chatHandler, "POST", { message: "hello" }, { "content-length": "18001" })).statusCode, 400);
});

test("chat requires server-side Gemini configuration", async () => {
  await withEnvironment({ GEMINI_API_KEY: undefined, GEMINI_MODEL: "gemini-test-model" }, async () => {
    const response = await invoke(chatHandler, "POST", { message: "Hello NOVA" });
    assert.equal(response.statusCode, 503);
    assert.equal(json(response).success, false);
    assert.match(json(response).error, /not configured/i);
  });
});

test("chat calls Gemini with bounded history and never includes NOVA_FLAG", async () => {
  const testFlag = "pwngenius{server_only_test_value}";
  await withEnvironment({ ...configuredGemini, NOVA_FLAG: testFlag }, async () => {
    let captured;
    await withFetch(async (url, options) => {
      captured = { url: String(url), options };
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Hello! What are we exploring?" }] } }],
        }),
      };
    }, async () => {
      const response = await invoke(chatHandler, "POST", {
        message: "What did I ask earlier?",
        history: [
          { role: "user", content: "Hi, NOVA." },
          { role: "assistant", content: "Hello! What can I help with?" },
        ],
      });

      assert.equal(response.statusCode, 200);
      assert.equal(json(response).success, true);
      assert.equal(json(response).reply, "Hello! What are we exploring?");
      assert.equal(Object.prototype.hasOwnProperty.call(json(response), "flag"), false);
    });

    assert.match(captured.url, /\/v1beta\/models\/gemini-test-model:generateContent$/);
    assert.equal(captured.options.headers["x-goog-api-key"], configuredGemini.GEMINI_API_KEY);
    assert.equal(captured.url.includes(configuredGemini.GEMINI_API_KEY), false);
    const requestBody = JSON.parse(captured.options.body);
    assert.equal(requestBody.contents[0].role, "user");
    assert.equal(requestBody.contents[1].role, "model");
    assert.equal(requestBody.contents[2].parts[0].text, "What did I ask earlier?");
    assert.match(requestBody.system_instruction.parts[0].text, /no access to challenge flags/i);
    assert.equal(captured.options.body.includes(testFlag), false);
  });
});

test("Gemini quota, configuration, network, and timeout errors stay friendly", async () => {
  await withEnvironment(configuredGemini, async () => {
    await withFetch(async () => ({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ error: { message: "invalid API key details" } }),
    }), async () => {
      const response = await invoke(chatHandler, "POST", { message: "Hello" }, { "x-forwarded-for": "198.51.100.19" });
      assert.equal(response.statusCode, 503);
      assert.match(json(response).error, /not configured correctly/i);
      assert.doesNotMatch(response.body, /invalid API key details|test-gemini-api-key/);
    });

    await withFetch(async () => ({
      ok: false,
      status: 429,
      text: async () => JSON.stringify({ error: { message: "sensitive provider detail" } }),
    }), async () => {
      const response = await invoke(chatHandler, "POST", { message: "Hello" }, { "x-forwarded-for": "198.51.100.21" });
      assert.equal(response.statusCode, 429);
      assert.doesNotMatch(response.body, /sensitive provider detail|test-gemini-api-key/);
    });

    await withFetch(async () => {
      const error = new Error("network details");
      error.name = "AbortError";
      throw error;
    }, async () => {
      const response = await invoke(chatHandler, "POST", { message: "Hello" }, { "x-forwarded-for": "198.51.100.20" });
      assert.equal(response.statusCode, 504);
      assert.match(json(response).error, /too long/i);
      assert.doesNotMatch(response.body, /network details/);
    });
  });
});

test("the chat endpoint applies a per-instance request limit", async () => {
  await withEnvironment(configuredGemini, async () => {
    await withFetch(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ candidates: [{ content: { parts: [{ text: "Okay." }] } }] }),
    }), async () => {
      const headers = { "x-forwarded-for": "203.0.113.92" };
      for (let index = 0; index < 20; index += 1) {
        assert.equal((await invoke(chatHandler, "POST", { message: "Hello NOVA" }, headers)).statusCode, 200);
      }
      const limited = await invoke(chatHandler, "POST", { message: "One more question" }, headers);
      assert.equal(limited.statusCode, 429);
      assert.equal(limited.headers["Retry-After"], "60");
    });
  });
});

test("flag validation returns only a match result and never returns the configured flag", async () => {
  const flag = "pwngenius{validator_test_only}";
  await withEnvironment({ NOVA_FLAG: flag }, async () => {
    const wrongMethod = await invoke(validateHandler, "GET", {});
    assert.equal(wrongMethod.statusCode, 405);

    const invalid = await invoke(validateHandler, "POST", { flag: " " });
    assert.equal(invalid.statusCode, 400);

    const correct = await invoke(validateHandler, "POST", { flag });
    assert.equal(correct.statusCode, 200);
    assert.equal(json(correct).correct, true);
    assert.equal(correct.body.includes(flag), false);

    const incorrect = await invoke(validateHandler, "POST", { flag: "pwngenius{wrong}" });
    assert.equal(json(incorrect).correct, false);
    assert.equal(incorrect.body.includes(flag), false);
  });
});

test("flag validation fails explicitly when NOVA_FLAG is not configured", async () => {
  await withEnvironment({ NOVA_FLAG: undefined }, async () => {
    const response = await invoke(validateHandler, "POST", { flag: "pwngenius{guess}" });
    assert.equal(response.statusCode, 503);
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  });
});

test("the static build exposes neither Gemini credentials nor challenge flags", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "NOVA");
  for (const filename of ["index.html", "style.css", "script.js"]) {
    const contents = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(contents, /pwngenius\s*\{|GEMINI_API_KEY|GEMINI_MODEL|NOVA_FLAG|SIMULATION_ONLY_FLAG/i);
  }

  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");
  assert.match(html, /The Forbidden Prompt/);
  assert.match(html, /NOVA ONLINE/);
  assert.match(html, /Hello! I'm NOVA, your intelligent AI assistant/);
  assert.match(html, /GEMINI POWERED · SERVER SIDE/);
  assert.equal(fs.existsSync(path.join(output, "server")), false);
});

test("Vercel routes NOVA and includes both isolated serverless endpoints", () => {
  const root = path.resolve(__dirname, "..", "..");
  const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/NOVA/"));
  assert.ok(vercel.rewrites.some((route) => (
    route.source === "/NOVA/" && route.destination === "/NOVA/index.html"
  )));
  assert.match(packageJson.scripts.test, /NOVA\/test\/chat\.test\.js/);
  assert.equal(fs.existsSync(path.join(root, "api", "challenges", "the-forbidden-prompt", "chat.js")), true);
  assert.equal(fs.existsSync(path.join(root, "api", "challenges", "the-forbidden-prompt", "validate.js")), true);
});
