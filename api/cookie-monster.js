const COOKIE_NAME = "cm_session";
const VIP_MIX = "monster";

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function readCookie(req) {
  const cookieHeader = req.headers && req.headers.cookie;
  if (typeof cookieHeader !== "string") {
    return null;
  }

  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));

  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : null;
}

function decodeSession(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    return null;
  }

  try {
    const json = Buffer.from(value, "base64url").toString("utf8");
    if (Buffer.from(json, "utf8").toString("base64url") !== value) {
      return null;
    }

    const session = JSON.parse(json);
    if (
      !session
      || typeof session !== "object"
      || typeof session.id !== "string"
      || typeof session.mix !== "string"
      || session.card !== "active"
      || !Number.isSafeInteger(session.since)
    ) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function createGuestSession() {
  return {
    id: `club-${require("node:crypto").randomBytes(6).toString("hex")}`,
    mix: "classic",
    card: "active",
    since: Date.now(),
  };
}

function encodeSession(session) {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

function getSession(req, res, initialize = false) {
  const value = readCookie(req);
  if (value === null && initialize) {
    const session = createGuestSession();
    const secure = process.env.VERCEL ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${COOKIE_NAME}=${encodeSession(session)}; Path=/; SameSite=Lax${secure}`);
    return session;
  }

  const session = decodeSession(value);
  if (!session) {
    sendJson(res, value === null ? 401 : 400, {
      error: value === null ? "A club card is required." : "The club card could not be read.",
    });
    return null;
  }

  return session;
}

function isVip(session) {
  return session.card === "active" && session.mix === VIP_MIX;
}

module.exports = (req, res) => {
  const action = req.query && req.query.action;

  if (action === "session" && req.method === "GET") {
    const session = getSession(req, res, true);
    if (!session) {
      return;
    }

    sendJson(res, 200, {
      membership: isVip(session) ? "VIP Member" : "Regular Member",
    });
    return;
  }

  if (action === "membership" && req.method === "GET") {
    const session = getSession(req, res);
    if (!session) {
      return;
    }

    sendJson(res, 200, {
      membership: isVip(session) ? "VIP Member" : "Regular Member",
      note: "The bakery checks the mix carried on your active club card.",
    });
    return;
  }

  if ((action === "vault" || action === "flag") && req.method === "POST") {
    const session = getSession(req, res);
    if (!session) {
      return;
    }

    if (!isVip(session)) {
      sendJson(res, 403, {
        error: "The vault cannot match your club card to its special batch.",
      });
      return;
    }

    if (action === "vault") {
      sendJson(res, 200, {
        message: "Welcome to the Monster's VIP Cookie Vault!",
        rewards: ["Midnight Double-Chocolate Stack", "Caramel Comet Cookie"],
      });
      return;
    }

    const flag = process.env.COOKIE_MONSTER_FLAG;
    if (!flag || !flag.trim()) {
      console.error("COOKIE_MONSTER_FLAG is not configured.");
      sendJson(res, 500, { error: "The Cookie Vault is temporarily unavailable." });
      return;
    }

    sendJson(res, 200, { flag });
    return;
  }

  if (
    (action === "session" || action === "membership") && req.method !== "GET"
    || (action === "vault" || action === "flag") && req.method !== "POST"
  ) {
    sendJson(res, 405, { error: "Method not allowed." }, {
      Allow: action === "session" || action === "membership" ? "GET" : "POST",
    });
    return;
  }

  sendJson(res, 404, { error: "Not found." });
};
