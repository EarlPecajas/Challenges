const { getLeaderboard } = require("../../../Arcade/server/leaderboard");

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

  sendJson(res, 200, { entries: getLeaderboard() });
};
