const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const overlay = document.querySelector("#screen-overlay");
const scoreValue = document.querySelector("#score-value");
const livesValue = document.querySelector("#lives-value");
const leaderboardList = document.querySelector("#leaderboard-list");
const leaderboardStatus = document.querySelector("#leaderboard-status");
const scoreForm = document.querySelector("#score-form");
const usernameInput = document.querySelector("#username");
const submitMessage = document.querySelector("#submit-message");
const submitButton = document.querySelector("#submit-button");
const finalScore = document.querySelector("#final-score");
const flagValue = document.querySelector("#flag-value");
const copyMessage = document.querySelector("#copy-message");

const API_ROOT = "/api/challenges/the-unbeatable-high-score";
const keys = new Set();
const stars = Array.from({ length: 75 }, () => ({
  x: Math.random(),
  y: Math.random(),
  size: 0.5 + Math.random() * 1.5,
  twinkle: Math.random() * Math.PI * 2,
}));

let width = 0;
let height = 0;
let pixelRatio = 1;
let animationFrame = 0;
let lastFrameAt = 0;
let spawnElapsed = 0;
let invulnerableFor = 0;
let gameState = "ready";
let score = 0;
let lives = 3;
let shots = [];
let asteroids = [];
let particles = [];
let player = { x: 0, y: 0, radius: 11, cooldown: 0 };
let submittedFlag = "";
let lastSubmittedEntry = null;

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(1, bounds.width);
  height = Math.max(1, bounds.height);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  if (gameState === "ready") {
    player.x = width / 2;
    player.y = height * 0.76;
  }
  draw();
}

function drawBackground(time) {
  context.fillStyle = "#070916";
  context.fillRect(0, 0, width, height);
  for (const star of stars) {
    const alpha = 0.3 + (Math.sin(time / 900 + star.twinkle) + 1) * 0.3;
    context.globalAlpha = alpha;
    context.fillStyle = star.size > 1.5 ? "#a99cff" : "#c8e8ff";
    context.fillRect(star.x * width, star.y * height, star.size, star.size);
  }
  context.globalAlpha = 1;
  const glow = context.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, height * 0.7);
  glow.addColorStop(0, "rgba(54, 37, 112, 0.07)");
  glow.addColorStop(1, "rgba(7, 9, 22, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
}

function drawPlayer(time) {
  if (invulnerableFor > 0 && Math.floor(time / 100) % 2 === 0) return;
  context.save();
  context.translate(player.x, player.y);
  context.shadowBlur = 17;
  context.shadowColor = "#4df5e5";
  context.fillStyle = "#d8ffff";
  context.strokeStyle = "#4df5e5";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, -14);
  context.lineTo(11, 11);
  context.lineTo(0, 7);
  context.lineTo(-11, 11);
  context.closePath();
  context.fill();
  context.stroke();
  if (keys.has("arrowup") || keys.has("w")) {
    context.fillStyle = "#a76bff";
    context.beginPath();
    context.moveTo(-4, 10);
    context.lineTo(0, 20 + Math.random() * 5);
    context.lineTo(4, 10);
    context.fill();
  }
  context.restore();
}

function drawAsteroid(asteroid) {
  context.save();
  context.translate(asteroid.x, asteroid.y);
  context.rotate(asteroid.rotation);
  context.strokeStyle = asteroid.color;
  context.lineWidth = 2;
  context.shadowBlur = 10;
  context.shadowColor = asteroid.color;
  context.beginPath();
  asteroid.points.forEach((point, index) => {
    const x = Math.cos(point.angle) * point.radius;
    const y = Math.sin(point.angle) * point.radius;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  context.fillStyle = "#12162a";
  context.fill();
  context.stroke();
  context.restore();
}

function draw(time = performance.now()) {
  if (!width || !height) return;
  drawBackground(time);
  for (const asteroid of asteroids) drawAsteroid(asteroid);
  context.fillStyle = "#b7ff56";
  context.shadowBlur = 12;
  context.shadowColor = "#b7ff56";
  for (const shot of shots) context.fillRect(shot.x - 1.5, shot.y - 7, 3, 14);
  context.shadowBlur = 0;
  for (const particle of particles) {
    context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    context.fillStyle = particle.color;
    context.fillRect(particle.x, particle.y, 3, 3);
  }
  context.globalAlpha = 1;
  if (lives > 0) drawPlayer(time);
}

function makeAsteroid() {
  const radius = 15 + Math.random() * 20;
  const points = Array.from({ length: 8 }, (_, index) => ({
    angle: (Math.PI * 2 * index) / 8,
    radius: radius * (0.72 + Math.random() * 0.35),
  }));
  const fromSide = Math.random() < 0.24;
  return {
    x: fromSide ? (Math.random() < 0.5 ? -radius : width + radius) : Math.random() * width,
    y: fromSide ? Math.random() * height * 0.58 : -radius,
    radius,
    vx: fromSide ? (Math.random() < 0.5 ? 1 : -1) * (25 + Math.random() * 38) : (Math.random() - 0.5) * 52,
    vy: 40 + Math.random() * 55 + Math.min(score / 180, 90),
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.3,
    color: ["#a76bff", "#4df5e5", "#9d90cb"][Math.floor(Math.random() * 3)],
    points,
  };
}

function burst(x, y, color, count = 10) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 25 + Math.random() * 105;
    const maxLife = 0.3 + Math.random() * 0.55;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: maxLife,
      maxLife,
      color,
    });
  }
}

function update(delta) {
  const directionX = Number(keys.has("arrowright") || keys.has("d")) - Number(keys.has("arrowleft") || keys.has("a"));
  const directionY = Number(keys.has("arrowdown") || keys.has("s")) - Number(keys.has("arrowup") || keys.has("w"));
  const magnitude = Math.hypot(directionX, directionY) || 1;
  player.x = Math.max(14, Math.min(width - 14, player.x + (directionX / magnitude) * 245 * delta));
  player.y = Math.max(16, Math.min(height - 16, player.y + (directionY / magnitude) * 245 * delta));

  player.cooldown -= delta;
  if (keys.has(" ") && player.cooldown <= 0) {
    shots.push({ x: player.x, y: player.y - 15, vy: -450 });
    player.cooldown = 0.18;
  }

  spawnElapsed += delta;
  const spawnInterval = Math.max(0.42, 1.12 - score / 24000);
  if (spawnElapsed >= spawnInterval) {
    spawnElapsed = 0;
    asteroids.push(makeAsteroid());
  }

  shots = shots.filter((shot) => {
    shot.y += shot.vy * delta;
    return shot.y > -15;
  });
  for (const asteroid of asteroids) {
    asteroid.x += asteroid.vx * delta;
    asteroid.y += asteroid.vy * delta;
    asteroid.rotation += asteroid.spin * delta;
  }
  for (const particle of particles) {
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.life -= delta;
  }
  particles = particles.filter((particle) => particle.life > 0);

  for (let asteroidIndex = asteroids.length - 1; asteroidIndex >= 0; asteroidIndex -= 1) {
    const asteroid = asteroids[asteroidIndex];
    if (invulnerableFor <= 0 && Math.hypot(asteroid.x - player.x, asteroid.y - player.y) < asteroid.radius + player.radius - 3) {
      asteroids.splice(asteroidIndex, 1);
      burst(asteroid.x, asteroid.y, "#ff668b", 15);
      lives -= 1;
      invulnerableFor = 1.4;
      updateHud();
      if (lives <= 0) {
        finishGame();
        return;
      }
      continue;
    }

    for (let shotIndex = shots.length - 1; shotIndex >= 0; shotIndex -= 1) {
      const shot = shots[shotIndex];
      if (Math.hypot(asteroid.x - shot.x, asteroid.y - shot.y) < asteroid.radius + 5) {
        shots.splice(shotIndex, 1);
        asteroids.splice(asteroidIndex, 1);
        score += 100 + Math.round(asteroid.radius * 2);
        updateHud();
        burst(asteroid.x, asteroid.y, asteroid.color, 12);
        break;
      }
    }
  }
  asteroids = asteroids.filter((asteroid) => asteroid.y < height + asteroid.radius && asteroid.x > -asteroid.radius * 2 && asteroid.x < width + asteroid.radius * 2);
  invulnerableFor = Math.max(0, invulnerableFor - delta);
}

function loop(time) {
  if (gameState !== "playing") return;
  const delta = Math.min((time - lastFrameAt) / 1000 || 0, 0.04);
  lastFrameAt = time;
  update(delta);
  draw(time);
  if (gameState === "playing") animationFrame = requestAnimationFrame(loop);
}

function updateHud() {
  scoreValue.textContent = String(score).padStart(6, "0");
  livesValue.textContent = lives > 0 ? `${"♥ ".repeat(lives).trim()}` : "—";
  livesValue.setAttribute("aria-label", `${lives} ${lives === 1 ? "life" : "lives"}`);
}

function showPanel(panel) {
  overlay.hidden = false;
  for (const child of overlay.children) child.hidden = child !== panel;
}

function startGame() {
  cancelAnimationFrame(animationFrame);
  score = 0;
  lives = 3;
  shots = [];
  asteroids = [];
  particles = [];
  spawnElapsed = 0;
  invulnerableFor = 0;
  player = { x: width / 2, y: height * 0.76, radius: 11, cooldown: 0 };
  submittedFlag = "";
  flagValue.textContent = "";
  submitMessage.textContent = "";
  copyMessage.textContent = "";
  lastSubmittedEntry = null;
  updateHud();
  gameState = "playing";
  overlay.hidden = true;
  document.querySelector("#pause-button").disabled = false;
  lastFrameAt = performance.now();
  animationFrame = requestAnimationFrame(loop);
}

function pauseGame() {
  if (gameState === "playing") {
    gameState = "paused";
    cancelAnimationFrame(animationFrame);
    showPanel(document.querySelector("#paused-panel"));
    document.querySelector("#pause-button").innerHTML = '▶ <span>RESUME</span>';
    draw();
  } else if (gameState === "paused") {
    resumeGame();
  }
}

function resumeGame() {
  gameState = "playing";
  overlay.hidden = true;
  document.querySelector("#pause-button").innerHTML = 'Ⅱ <span>PAUSE</span>';
  lastFrameAt = performance.now();
  animationFrame = requestAnimationFrame(loop);
}

function finishGame() {
  gameState = "over";
  cancelAnimationFrame(animationFrame);
  finalScore.textContent = score.toLocaleString();
  document.querySelector("#pause-button").disabled = true;
  document.querySelector("#pause-button").innerHTML = 'Ⅱ <span>PAUSE</span>';
  showPanel(document.querySelector("#game-over-panel"));
  usernameInput.focus({ preventScroll: true });
}

function formatScore(value) {
  return Number(value).toLocaleString("en-US");
}

function renderLeaderboard(entries, options = {}) {
  leaderboardList.replaceChildren();
  const rows = entries.slice(0, 10);
  if (!rows.length) {
    const empty = document.createElement("li");
    empty.className = "leaderboard-loading";
    empty.textContent = "NO SCORES YET. BE THE FIRST!";
    leaderboardList.append(empty);
    return;
  }

  rows.forEach((entry, index) => {
    const row = document.createElement("li");
    const rank = document.createElement("span");
    const pilot = document.createElement("span");
    const points = document.createElement("span");
    row.className = "leaderboard-row";
    if (index < 3) row.classList.add(["top-one", "top-two", "top-three"][index]);
    if (entry.sample) row.classList.add("sample");
    if (options.highlightId && entry.id === options.highlightId) row.classList.add("player-entry");
    rank.className = "rank";
    rank.textContent = `#${String(index + 1).padStart(2, "0")}`;
    pilot.className = "pilot";
    pilot.textContent = entry.username;
    points.className = "points";
    points.textContent = formatScore(entry.score);
    row.append(rank, pilot, points);
    leaderboardList.append(row);
  });
}

async function loadLeaderboard() {
  try {
    const response = await fetch(`${API_ROOT}/leaderboard`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Leaderboard request failed (${response.status}).`);
    const result = await response.json();
    if (!Array.isArray(result.entries)) throw new Error("Leaderboard response was invalid.");
    const entries = result.entries.slice();
    if (lastSubmittedEntry && !entries.some((entry) => entry.id === lastSubmittedEntry.id)) {
      entries.push(lastSubmittedEntry);
    }
    entries.sort((left, right) => right.score - left.score);
    renderLeaderboard(entries, { highlightId: lastSubmittedEntry && lastSubmittedEntry.id });
    const storageStatus = result.storageConfigured
      ? "LIVE PILOT SCORES + ARCADE DEMOS"
      : "DEMO SCORES · PERSISTENT STORAGE NOT CONFIGURED";
    const ownScoreStatus = lastSubmittedEntry
      ? ` · YOUR SCORE: ${formatScore(lastSubmittedEntry.score)}`
      : "";
    leaderboardStatus.textContent = `${storageStatus}${ownScoreStatus}`;
  } catch (error) {
    leaderboardList.replaceChildren();
    const fallback = document.createElement("li");
    fallback.className = "leaderboard-loading";
    fallback.textContent = "LEADERBOARD TEMPORARILY OFFLINE";
    leaderboardList.append(fallback);
    leaderboardStatus.textContent = "YOUR SCORE CAN STILL BE SUBMITTED.";
    console.error("Could not load the arcade leaderboard:", error);
  }
}

async function submitScore(event) {
  event.preventDefault();
  if (!scoreForm.reportValidity()) return;
  submitButton.disabled = true;
  submitMessage.textContent = "TRANSMITTING SCORE...";
  try {
    const response = await fetch(`${API_ROOT}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: usernameInput.value.trim(), score }),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `Score submission failed (${response.status}).`);

    lastSubmittedEntry = result.entry || null;
    if (result.victory === true && typeof result.flag === "string" && result.flag) {
      submittedFlag = result.flag;
      flagValue.textContent = submittedFlag;
      showPanel(document.querySelector("#victory-panel"));
    } else {
      submitMessage.textContent = result.leaderboardSaved
        ? "SCORE LOCKED IN. NICE FLIGHT!"
        : "SCORE ACCEPTED. PERSISTENT LEADERBOARD STORAGE IS OFFLINE.";
    }
    await loadLeaderboard();
  } catch (error) {
    submitMessage.textContent = error.message || "SCORE TRANSMISSION FAILED. TRY AGAIN.";
    console.error("Could not submit the arcade score:", error);
  } finally {
    submitButton.disabled = false;
  }
}

async function copySubmittedFlag() {
  if (!submittedFlag) return;
  try {
    await navigator.clipboard.writeText(submittedFlag);
    copyMessage.textContent = "FLAG COPIED!";
  } catch (error) {
    copyMessage.textContent = "COPY FAILED — SELECT THE FLAG TO COPY.";
    console.error("Could not copy the challenge flag:", error);
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key) && gameState === "playing") {
    event.preventDefault();
  }
  if (event.key === "Escape") {
    if (gameState === "playing" || gameState === "paused") pauseGame();
    return;
  }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "w", "a", "s", "d"].includes(key)) keys.add(key);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", resizeCanvas);
document.querySelector("#play-button").addEventListener("click", startGame);
document.querySelector("#again-button").addEventListener("click", startGame);
document.querySelector("#victory-again-button").addEventListener("click", startGame);
document.querySelector("#resume-button").addEventListener("click", resumeGame);
document.querySelector("#pause-button").addEventListener("click", pauseGame);
document.querySelector("#copy-flag").addEventListener("click", copySubmittedFlag);
scoreForm.addEventListener("submit", submitScore);

resizeCanvas();
updateHud();
loadLeaderboard();
