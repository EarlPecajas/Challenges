const { randomUUID } = require("node:crypto");

const STORAGE_KEY = "pwngenius:the-unbeatable-high-score:scores";
const SAMPLES = [
  { id: "demo-1", username: "NEBULA_ACE", score: 8740, sample: true },
  { id: "demo-2", username: "PIXELPILOT", score: 7260, sample: true },
  { id: "demo-3", username: "ORBITAL_OWL", score: 5930, sample: true },
  { id: "demo-4", username: "STAR_DUST", score: 4810, sample: true },
  { id: "demo-5", username: "COMET_KID", score: 3620, sample: true },
  { id: "demo-6", username: "MOONSHOT", score: 2480, sample: true },
  { id: "demo-7", username: "VOID_RIDER", score: 1910, sample: true },
  { id: "demo-8", username: "LUNAR_LASS", score: 1330, sample: true },
  { id: "demo-9", username: "ION_STORM", score: 820, sample: true },
  { id: "demo-10", username: "ROCKET_RO", score: 410, sample: true },
];

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token) return null;
  if (!url || !token) throw new Error("Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required.");
  return { url: url.replace(/\/+$/, ""), token };
}

async function redisCommand(command) {
  const config = getRedisConfig();
  if (!config) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Leaderboard storage returned HTTP ${response.status}.`);
    const result = await response.json();
    if (result.error) throw new Error(`Leaderboard storage error: ${result.error}`);
    return result.result;
  } finally {
    clearTimeout(timeout);
  }
}

async function saveScore(username, score) {
  const entry = { id: randomUUID(), username, score, sample: false };
  const result = await redisCommand(["ZADD", STORAGE_KEY, score, JSON.stringify(entry)]);
  if (result !== null && !Number.isInteger(result)) {
    throw new Error("Leaderboard storage returned an invalid score-write response.");
  }
  return { entry, saved: result !== null };
}

async function getLeaderboard() {
  const result = await redisCommand(["ZREVRANGE", STORAGE_KEY, "0", "19"]);
  const actualScores = result === null
    ? []
    : result.map((value) => {
      const entry = JSON.parse(value);
      if (
        entry === null
        || typeof entry !== "object"
        || typeof entry.username !== "string"
        || !Number.isSafeInteger(entry.score)
      ) {
        throw new Error("Leaderboard storage contained an invalid score entry.");
      }
      return { id: entry.id, username: entry.username, score: entry.score, sample: false };
    });
  const entries = [...actualScores, ...SAMPLES]
    .sort((left, right) => right.score - left.score)
    .slice(0, 10);
  return { entries, storageConfigured: getRedisConfig() !== null };
}

module.exports = { getLeaderboard, getRedisConfig, saveScore };
