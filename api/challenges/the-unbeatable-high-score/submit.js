const { saveScore } = require("../../../TheUnbeatableHighScore/server/leaderboard");

const WINNING_SCORE = 10000;
const MAX_BODY_BYTES = 2048;

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function getBody(req) {
  const contentLength = Number(req.headers && req.headers["content-length"]);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return null;
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) return null;
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  if (req.body && typeof req.body === "object") {
    const bodySize = Buffer.byteLength(JSON.stringify(req.body), "utf8");
    if (bodySize > MAX_BODY_BYTES) return null;
  }
  return req.body;
}

function isValidSubmission(body) {
  return body !== null
    && typeof body === "object"
    && !Array.isArray(body)
    && typeof body.username === "string"
    && body.username.trim().length > 0
    && body.username.trim().length <= 24
    && Number.isSafeInteger(body.score)
    && body.score >= 0;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed." }, { Allow: "POST" });
    return;
  }

  const body = getBody(req);
  if (!isValidSubmission(body)) {
    sendJson(res, 400, { error: "Enter a username of up to 24 characters and a non-negative integer score." });
    return;
  }

  const username = body.username.trim();
  let scoreEntry = null;
  let leaderboardSaved = false;
  try {
    const saved = await saveScore(username, body.score);
    scoreEntry = saved.entry;
    leaderboardSaved = saved.saved;
  } catch (error) {
    console.error("The Unbeatable High Score could not save a leaderboard entry.", error);
  }

  if (body.score >= WINNING_SCORE) {
    const flag = process.env.UNBEATABLE_HIGH_SCORE_FLAG;
    if (!flag || !flag.trim()) {
      console.error("UNBEATABLE_HIGH_SCORE_FLAG is not configured.");
      sendJson(res, 503, { error: "The world-record response is not configured." });
      return;
    }
    sendJson(res, 200, {
      accepted: true,
      victory: true,
      score: body.score,
      flag,
      entry: scoreEntry,
      leaderboardSaved,
    });
    return;
  }

  sendJson(res, 200, {
    accepted: true,
    victory: false,
    score: body.score,
    entry: scoreEntry,
    leaderboardSaved,
  });
};
