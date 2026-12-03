const stage = document.querySelector("#gift-stage");
const gift = document.querySelector("#gift");
const reveal = document.querySelector("#reveal");
const flagValue = document.querySelector("#flag-value");
const giftStatus = document.querySelector("#gift-status");
const copyButton = document.querySelector("#copy-flag");
const copyStatus = document.querySelector("#copy-status");
const snowfall = document.querySelector("#snowfall");

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const desktopPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
const ESCAPE_DISTANCE = 205;
const MOVE_COOLDOWN_MS = 420;

let movementEnabled = desktopPointer.matches && !prefersReducedMotion;
let giftOpened = false;
let openingGift = false;
let lastEscapeAt = -MOVE_COOLDOWN_MS;
let revealedFlag = "";

function createSnowfall() {
  const flakeCount = prefersReducedMotion ? 12 : 38;

  for (let index = 0; index < flakeCount; index += 1) {
    const flake = document.createElement("span");
    const size = 2 + Math.random() * 4;

    flake.className = "snowflake";
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.opacity = `${0.3 + Math.random() * 0.65}`;
    flake.style.animationDuration = `${8 + Math.random() * 13}s`;
    flake.style.animationDelay = `${-Math.random() * 18}s`;
    snowfall.append(flake);
  }
}

function findGiftPosition(pointerX, pointerY) {
  const stageBounds = stage.getBoundingClientRect();
  const giftBounds = gift.getBoundingClientRect();
  const halfWidth = giftBounds.width / 2;
  const halfHeight = giftBounds.height / 2;
  const padding = 10;

  let position = {
    x: halfWidth + Math.random() * (stageBounds.width - giftBounds.width - padding * 2),
    y: halfHeight + Math.random() * (stageBounds.height - giftBounds.height - padding * 2),
  };

  for (let attempt = 0; attempt < 18; attempt += 1) {
    position = {
      x: padding + halfWidth + Math.random() * (stageBounds.width - giftBounds.width - padding * 2),
      y: padding + halfHeight + Math.random() * (stageBounds.height - giftBounds.height - padding * 2),
    };

    const candidateX = stageBounds.left + position.x;
    const candidateY = stageBounds.top + position.y;
    const distance = Math.hypot(candidateX - pointerX, candidateY - pointerY);

    if (distance > ESCAPE_DISTANCE + halfWidth) {
      break;
    }
  }

  return position;
}

function moveGiftAwayFromPointer(event) {
  if (!movementEnabled || giftOpened || !desktopPointer.matches) {
    return;
  }

  const giftBounds = gift.getBoundingClientRect();
  const giftCenterX = giftBounds.left + giftBounds.width / 2;
  const giftCenterY = giftBounds.top + giftBounds.height / 2;
  const distance = Math.hypot(event.clientX - giftCenterX, event.clientY - giftCenterY);
  const now = performance.now();

  if (distance > ESCAPE_DISTANCE || now - lastEscapeAt < MOVE_COOLDOWN_MS) {
    return;
  }

  const nextPosition = findGiftPosition(event.clientX, event.clientY);
  gift.style.left = `${nextPosition.x}px`;
  gift.style.top = `${nextPosition.y}px`;
  lastEscapeAt = now;
}

function refuseOpeningWhileMoving() {
  gift.classList.remove("cannot-open");
  void gift.offsetWidth;
  gift.classList.add("cannot-open");
  window.setTimeout(() => gift.classList.remove("cannot-open"), 260);
}

function celebrate() {
  if (prefersReducedMotion) {
    return;
  }

  const colors = ["#f3cb78", "#d94b55", "#4fbd87", "#fff8e9", "#8db9dc"];
  const pieceCount = 46;

  for (let index = 0; index < pieceCount; index += 1) {
    const piece = document.createElement("span");
    const drift = `${Math.round(Math.random() * 240 - 120)}px`;

    piece.className = "celebration";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.65}s`;
    piece.style.setProperty("--drift", drift);
    document.body.append(piece);
    piece.addEventListener("animationend", () => piece.remove(), { once: true });
  }
}

async function openGift() {
  if (giftOpened || openingGift) {
    return;
  }

  if (movementEnabled) {
    refuseOpeningWhileMoving();
    return;
  }

  openingGift = true;
  gift.disabled = true;
  giftStatus.textContent = "";

  try {
    const response = await fetch("../api/santas-flag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Gift request failed with status ${response.status}.`);
    }

    const result = await response.json();
    if (typeof result.flag !== "string" || !result.flag) {
      throw new Error("Gift response did not contain a flag.");
    }

    revealedFlag = result.flag;
    giftOpened = true;
    movementEnabled = false;
    gift.classList.add("is-open");
    gift.setAttribute("aria-label", "Santa's present is open");
    gift.setAttribute("aria-pressed", "true");
    flagValue.textContent = revealedFlag;
    reveal.hidden = false;
    celebrate();
    reveal.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  } catch (error) {
    giftStatus.textContent = "Santa's workshop is having trouble. Please try again.";
    console.error("Could not retrieve Santa's gift:", error);
  } finally {
    openingGift = false;
    gift.disabled = giftOpened;
  }
}

async function copyFlag() {
  if (!revealedFlag) {
    return;
  }

  try {
    await navigator.clipboard.writeText(revealedFlag);
    copyStatus.textContent = "Copied! Merry Christmas!";
  } catch (error) {
    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = revealedFlag;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    temporaryInput.select();

    const copied = document.execCommand("copy");
    temporaryInput.remove();

    if (copied) {
      copyStatus.textContent = "Copied! Merry Christmas!";
      return;
    }

    copyStatus.textContent = "Copy failed. Please select and copy the flag.";
    console.error("Clipboard access failed:", error);
  }
}

createSnowfall();
stage.addEventListener("pointermove", moveGiftAwayFromPointer);
gift.addEventListener("click", openGift);
copyButton.addEventListener("click", copyFlag);
