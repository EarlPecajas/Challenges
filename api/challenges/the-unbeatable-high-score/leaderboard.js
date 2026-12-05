const { getLeaderboard } = require("../../../TheUnbeatableHighScore/server/leaderboard");

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

module.exports = async (req, res) => {
  if (req.method !== "GET") {
    sendJson(res, 405, { error: "Method not allowed." }, { Allow: "GET" });
    return;
  }

  try {
    const leaderboard = await getLeaderboard();
    sendJson(res, 200, leaderboard);
  } catch (error) {
    console.error("The Unbeatable High Score leaderboard request failed.", error);
    sendJson(res, 503, { error: "The leaderboard is temporarily unavailable." });
  }
};
