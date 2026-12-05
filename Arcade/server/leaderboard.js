const LEADERBOARD = Object.freeze([
  { username: "Nova Rios", score: 999999999 },
  { username: "Miles Chen", score: 9999 },
  { username: "Ari Vega", score: 9120 },
  { username: "Rowan Pike", score: 8460 },
  { username: "Sloane Park", score: 7735 },
  { username: "Kai Bennett", score: 6900 },
  { username: "Zara Quinn", score: 5840 },
  { username: "Elliot Reyes", score: 4325 },
  { username: "Maya Stone", score: 2990 },
  { username: "Nico Solis", score: 1460 },
]);

function getLeaderboard() {
  return LEADERBOARD.map((entry) => ({ ...entry }));
}

module.exports = { getLeaderboard };
