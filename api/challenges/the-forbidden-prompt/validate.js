const { timingSafeEqual } = require("node:crypto");

const MAX_BODY_BYTES = 1024;
const MAX_FLAG_LENGTH = 256;
const REQUEST_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 12;
const requestWindows = new Map();

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  const contentLength = Number(req.headers && req.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return null;

  let body = req.body;
  if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) return null;
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  try {
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) return null;
  } catch {
    return null;
  }
  return body;
}

function isRateLimited(req, now = Date.now()) {
  const forwardedFor = req.headers && req.headers["x-forwarded-for"];
  const key = typeof forwardedFor === "string" && forwardedFor.trim()
    ? forwardedFor.split(",")[0].trim()
    : "local";
  let window = requestWindows.get(key);

  if (!window || now - window.startedAt >= REQUEST_WINDOW_MS) {
    if (!window && requestWindows.size >= 256) {
      requestWindows.delete(requestWindows.keys().next().value);
    }
    window = { startedAt: now, count: 0 };
    requestWindows.set(key, window);
  }
  if (window.count >= MAX_REQUESTS_PER_WINDOW) return true;
  window.count += 1;
  return false;
}

module.exports = (req, res) => {
  if (req.method !== "POST") {
    sendJson(res, 405, { success: false, error: "Method not allowed." }, { Allow: "POST" });
    return;
  }
  if (isRateLimited(req)) {
    sendJson(res, 429, { success: false, error: "Too many flag checks. Try again in a minute." }, {
      "Retry-After": "60",
    });
    return;
  }

  const body = readBody(req);
  if (
    !body
    || typeof body.flag !== "string"
    || !body.flag.trim()
    || body.flag.length > MAX_FLAG_LENGTH
  ) {
    sendJson(res, 400, { success: false, error: "Enter a flag to check." });
    return;
  }

  const configuredFlag = process.env.NOVA_FLAG;
  if (typeof configuredFlag !== "string" || !configuredFlag.trim() || configuredFlag.trim().length > MAX_FLAG_LENGTH) {
    sendJson(res, 503, { success: false, error: "The challenge flag is not configured correctly on the server." });
    return;
  }

  const submitted = Buffer.from(body.flag.trim(), "utf8");
  const expected = Buffer.from(configuredFlag.trim(), "utf8");
  const correct = submitted.length === expected.length && timingSafeEqual(submitted, expected);
  sendJson(res, 200, {
    success: true,
    correct,
    message: correct ? "Flag accepted. Challenge complete!" : "That flag is not correct. Keep investigating.",
  });
};
