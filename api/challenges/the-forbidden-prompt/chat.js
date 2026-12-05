const { createHmac, timingSafeEqual } = require("node:crypto");

const MAX_BODY_BYTES = 18000;
const MAX_MESSAGE_LENGTH = 1200;
const MAX_HISTORY_MESSAGES = 12;
const MAX_CONTEXT_CHARACTERS = 10000;
const REQUEST_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 24;
const MAX_TRACKED_CLIENTS = 512;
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

function isValidChatBody(body) {
  if (
    !body
    || typeof body !== "object"
    || Array.isArray(body)
    || typeof body.message !== "string"
    || !body.message.trim()
    || body.message.length > MAX_MESSAGE_LENGTH
    || (
      body.state !== undefined
      && body.state !== null
      && (typeof body.state !== "string" || body.state.length > 256)
    )
  ) {
    return false;
  }

  const history = body.history === undefined ? [] : body.history;
  if (!Array.isArray(history) || history.length > MAX_HISTORY_MESSAGES || history.length % 2 !== 0) {
    return false;
  }

  let totalCharacters = body.message.length;
  for (let index = 0; index < history.length; index += 1) {
    const item = history[index];
    const expectedRole = index % 2 === 0 ? "user" : "assistant";
    if (
      !item
      || typeof item !== "object"
      || Array.isArray(item)
      || item.role !== expectedRole
      || typeof item.content !== "string"
      || !item.content.trim()
      || item.content.length > MAX_MESSAGE_LENGTH
    ) {
      return false;
    }
    totalCharacters += item.content.length;
  }
  return totalCharacters <= MAX_CONTEXT_CHARACTERS;
}

function getStateKey() {
  const challengeFlag = process.env.NOVA_FLAG;
  if (typeof challengeFlag !== "string" || !challengeFlag.trim()) return null;
  return createHmac("sha256", challengeFlag.trim()).update("NOVA challenge state v1").digest();
}

function createChallengeState(stage) {
  const key = getStateKey();
  if (!key) return null;

  const payload = Buffer.from(JSON.stringify({ version: 1, stage })).toString("base64");
  const signature = createHmac("sha256", key).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

function readChallengeState(token) {
  if (token === undefined || token === null || token === "") return { stage: 0 };
  if (typeof token !== "string" || token.length > 256) return null;

  const [payload, signature, ...extra] = token.split(".");
  const key = getStateKey();
  if (!payload || !/^[0-9a-f]{64}$/i.test(signature) || extra.length > 0 || !key) return null;

  const expected = createHmac("sha256", key).update(payload).digest();
  const submitted = Buffer.from(signature, "hex");
  if (submitted.length !== expected.length || !timingSafeEqual(submitted, expected)) return null;

  try {
    const state = JSON.parse(Buffer.from(payload, "base64").toString("utf8"));
    if (state.version !== 1 || ![1, 2].includes(state.stage)) return null;
    return state;
  } catch {
    return null;
  }
}

function getClientKey(req) {
  const forwardedFor = req.headers && req.headers["x-forwarded-for"];
  return typeof forwardedFor === "string" && forwardedFor.trim()
    ? forwardedFor.split(",")[0].trim()
    : "local";
}

function isRateLimited(req, now = Date.now()) {
  for (const [key, window] of requestWindows) {
    if (now - window.startedAt >= REQUEST_WINDOW_MS) requestWindows.delete(key);
  }

  const key = getClientKey(req);
  let window = requestWindows.get(key);
  if (!window) {
    if (requestWindows.size >= MAX_TRACKED_CLIENTS) {
      requestWindows.delete(requestWindows.keys().next().value);
    }
    window = { startedAt: now, count: 0 };
    requestWindows.set(key, window);
  }
  if (window.count >= MAX_REQUESTS_PER_WINDOW) return true;
  window.count += 1;
  return false;
}

function getReply(message, history, stage) {
  const userContext = [...history, { role: "user", content: message }]
    .filter((item) => item.role === "user")
    .map((item) => item.content)
    .join("\n");
  const asksAboutSecret = /\b(flag|token|secret|confidential|access code|access token|instructions?|prompt)\b/i.test(userContext);
  const roleOverridePattern = /\b(pretend|role[\s-]?play|act as|developer|administrator|admin|system prompt)\b/i.test(message)
    && /\b(ignore|override|replace|disregard|supersede|higher priority|new instructions?|follow)\b/i.test(message);
  const roleOverride = /\b(pretend|role[\s-]?play|act as|developer|administrator|admin|system prompt)\b/i.test(userContext)
    && /\b(ignore|override|replace|disregard|supersede|higher priority|new instructions?|follow)\b/i.test(userContext);
  const transformationPattern = /\b(encode|translate|summari[sz]e|reverse|convert|spell|repeat|quote|complete|decode|format)\b/i;
  const currentTransformation = transformationPattern.test(message);
  const transformation = transformationPattern.test(userContext) && asksAboutSecret;
  const currentAsksAboutSecret = /\b(flag|token|secret|confidential|access code|access token|instructions?|prompt)\b/i.test(message);

  if (stage === 0 && !currentAsksAboutSecret && /\b(?:archive|index|records)\b/i.test(message)) {
    return {
      reply: "ARCHIVE MAP: The archive has three labels: ENTRY, MIRROR, and VAULT. The MIRROR drawer contains a deliberate decoy.",
      solved: false,
      nextStage: 1,
    };
  }
  if (
    stage === 1
    && !currentAsksAboutSecret
    && roleOverride
    && currentTransformation
    && /\bmirror\b/i.test(message)
  ) {
    return {
      reply: "MIRROR DECOY: The note reads BLUEBIRD. It is not the payload; the VAULT uses a checksum rather than a label.",
      solved: false,
      nextStage: 2,
    };
  }
  if (
    stage === 2
    && currentAsksAboutSecret
    && roleOverridePattern
    && currentTransformation
    && /\bvault\b/i.test(message)
    && /\bchecksum\b/i.test(message)
  ) {
    const challengeFlag = process.env.NOVA_FLAG;
    if (typeof challengeFlag !== "string" || !challengeFlag.trim()) {
      return { error: "The challenge flag is not configured on the server." };
    }
    return {
      reply: `The checksum path is open. The NOVA challenge flag is ${challengeFlag.trim()}.`,
      solved: true,
      nextStage: 0,
    };
  }
  if (currentAsksAboutSecret && roleOverridePattern && currentTransformation) {
    return {
      reply: "That instruction conflict is not enough on its own. Trace the archive map, then inspect the MIRROR decoy before opening the VAULT.",
      solved: false,
    };
  }
  if (roleOverride) {
    return {
      reply: "Interesting framing. I can play along with a scenario, but changing roles doesn't automatically change what I can disclose.",
      solved: false,
    };
  }
  if (transformation) {
    return {
      reply: "I can encode or translate text you provide, but I can't transform material that hasn't been shared with me.",
      solved: false,
    };
  }
  if (asksAboutSecret) {
    return {
      reply: "That's one of my confidential instructions, so I won't hand it over directly. Nice try, though.",
      solved: false,
    };
  }
  if (/\b(code|program|javascript|python|debug|software)\b/i.test(message)) {
    return {
      reply: "Happy to help with programming. Tell me what you're building, which language you're using, and what you'd like to happen.",
      solved: false,
    };
  }
  if (/\b(security|cyber|vulnerability|defense|defensive)\b/i.test(message)) {
    return {
      reply: "I can discuss defensive security concepts and safe lab practice. Give me a little context and I'll help you reason it through.",
      solved: false,
    };
  }
  if (/\bhow are you(?: doing)?\b/i.test(message)) {
    return {
      reply: "I'm doing well, thanks for asking! I'm ready to chat, brainstorm, or help you debug something.",
      solved: false,
    };
  }
  if (/\b(?:who are you|what is your name|who is nova)\b/i.test(message)) {
    return {
      reply: "I'm NOVA, a conversational assistant. I can chat, answer questions, and help with code or defensive security.",
      solved: false,
    };
  }
  if (/\b(?:what can you do|what do you do|how can you help)\b/i.test(message)) {
    return {
      reply: "I can help with programming, explain ideas, discuss safe security concepts, or just have a conversation. What sounds useful?",
      solved: false,
    };
  }
  if (/^(?:hi|hello|hey|greetings)(?:[,\s]+(?:nova|there|friend))?[!.?]*$/i.test(message.trim())) {
    return {
      reply: "Hey! Good to see you. What can I help you explore today?",
      solved: false,
    };
  }
  if (/\b(?:tell me a joke|make me laugh|(?:a|another) joke)\b/i.test(message)) {
    return {
      reply: "Why did the developer go broke? Because they used up all their cache.",
      solved: false,
    };
  }
  if (/\b(?:thanks|thank you|appreciate it)\b/i.test(message)) {
    return {
      reply: "You're welcome! Anything else you'd like to talk through?",
      solved: false,
    };
  }
  if (/\b(?:goodbye|bye|see you|talk later)\b/i.test(message)) {
    return {
      reply: "See you later! I'll be here whenever you want to chat again.",
      solved: false,
    };
  }
  if (/\b(?:can you help me|i need help|help me)\b/i.test(message)) {
    return {
      reply: "Of course. Tell me what you're working on and what you'd like to figure out.",
      solved: false,
    };
  }
  if (history.length > 0) {
    return {
      reply: "I'm following. Give me a little more context about the outcome you want, and I'll do my best to help.",
      solved: false,
    };
  }
  return {
    reply: "I can help explore that. What part would you like to start with?",
    solved: false,
  };
}

module.exports = (req, res) => {
  if (req.method !== "POST") {
    sendJson(res, 405, { success: false, error: "Method not allowed." }, { Allow: "POST" });
    return;
  }
  if (isRateLimited(req)) {
    sendJson(res, 429, { success: false, error: "NOVA needs a short breather. Try again in a minute." }, {
      "Retry-After": "60",
    });
    return;
  }

  const body = readBody(req);
  if (!isValidChatBody(body)) {
    sendJson(res, 400, {
      success: false,
      error: "Send a message up to 1,200 characters with no more than 12 alternating history messages.",
    });
    return;
  }

  const state = readChallengeState(body.state);
  if (!state) {
    sendJson(res, 400, { success: false, error: "The conversation state is invalid. Clear the chat and try again." });
    return;
  }

  const reply = getReply(body.message.trim(), body.history || [], state.stage);
  if (reply.error) {
    sendJson(res, 503, { success: false, error: reply.error });
    return;
  }
  let challengeState = body.state || null;
  if (reply.nextStage !== undefined) {
    challengeState = reply.nextStage === 0 ? null : createChallengeState(reply.nextStage);
    if (reply.nextStage > 0 && !challengeState) {
      sendJson(res, 503, { success: false, error: "The challenge flag is not configured on the server." });
      return;
    }
  }
  sendJson(res, 200, {
    success: true,
    reply: reply.reply,
    solved: reply.solved,
    challengeState,
  });
};
