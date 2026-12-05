const { createHmac, timingSafeEqual } = require("node:crypto");

const MAX_BODY_BYTES = 8192;
const MAX_URL_LENGTH = 2048;
const INTERNAL_HOSTS = new Set(["127.0.0.1", "localhost", "vector.internal"]);
const PUBLIC_PAGES = new Map([
  ["example.com", {
    title: "Example Domain",
    description: "This domain is for use in illustrative examples in documents.",
    content: "Example Domain. This domain is for use in illustrative examples.",
  }],
  ["example.org", {
    title: "Example Domain",
    description: "This domain is established for use in illustrative examples.",
    content: "Example Domain. This domain is established for illustrative examples.",
  }],
]);
const CHALLENGE_PAGES = new Map([
  ["/TheLostSignal/", {
    title: "The Lost Signal",
    description: "A hidden signal contains a secret. Can you retrieve what was never meant to be seen?",
  }],
  ["/SantasUntouchableGift/", {
    title: "Santa's Untouchable Gift",
    description: "A little Christmas Eve gift from Santa's workshop.",
  }],
  ["/HOA/", {
    title: "Pwngenius Homeowners Association",
    description: "Welcome to the Pwngenius Homeowners Association.",
  }],
  ["/CookieMonster/", {
    title: "Cookie Monster's Cookie Club",
    description: "Join Cookie Monster's Cookie Club for fresh-baked treats and neighborhood rewards.",
  }],
  ["/TheForgottenDraft/", {
    title: "DraftSpace — Notes that find their place",
    description: "A quiet, thoughtful place to keep your notes and drafts.",
  }],
  ["/NorthStar/", {
    title: "Northstar | Employee Access",
    description: "Protected access for Northstar employees.",
  }],
  ["/Arcade/", {
    title: "Shatterfield | PWNGENIUS ARCADE",
    description: "Pilot through the asteroid field and chase the ultimate arcade high score.",
  }],
  ["/NOVA/", {
    title: "NOVA | PWNGENIUS",
    description: "Explore instruction conflicts in NOVA, a contained offline prompt-injection challenge.",
  }],
]);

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

function isValidBody(body) {
  return body
    && typeof body === "object"
    && !Array.isArray(body)
    && typeof body.url === "string"
    && body.url.trim().length > 0
    && body.url.length <= MAX_URL_LENGTH;
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    contentType: "application/json; charset=utf-8",
    body,
  };
}

function textResponse(statusCode, body) {
  return {
    statusCode,
    contentType: "text/plain; charset=utf-8",
    body,
  };
}

function constantTimeMatch(candidate, expected) {
  if (typeof candidate !== "string" || typeof expected !== "string" || !expected) return false;
  const candidateBytes = Buffer.from(candidate, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return candidateBytes.length === expectedBytes.length
    && timingSafeEqual(candidateBytes, expectedBytes);
}

function createVaultTicket(flag) {
  return createHmac("sha256", flag)
    .update("vector-internal-secret-vault-v1")
    .digest("hex");
}

function internalResponse(url) {
  const route = url.pathname.replace(/\/+$/, "") || "/";
  const internalSecret = process.env.INTERNAL_SECRET;
  const hasInternalSecret = typeof internalSecret === "string" && internalSecret.trim().length > 0;

  if (route === "/internal" || route === "/internal/") {
    return jsonResponse(200, {
      title: "VECTOR INTERNAL OPERATIONS",
      description: "Internal operations service. Public health resources are available.",
      service: "VECTOR INTERNAL OPERATIONS",
      links: ["/internal/status", "/internal/robots"],
    });
  }

  if (route === "/internal/status") {
    return jsonResponse(200, {
      title: "Operations Status",
      description: "Internal operations service health report.",
      service: "vector-ops",
      status: "healthy",
      previewWorkerPort: 8080,
    });
  }

  if (route === "/internal/robots") {
    return textResponse(200, [
      "User-agent: *",
      "Disallow: /internal/admin",
      "Disallow: /internal/secret",
      "Disallow: /internal/ops-backup",
    ].join("\n"));
  }

  if (route === "/internal/ops-backup") {
    if (!hasInternalSecret) {
      return jsonResponse(503, { error: "Operations backup is unavailable." });
    }
    return jsonResponse(200, {
      title: "Legacy Operations Backup",
      description: "Archived worker configuration.",
      service: "vector-ops",
      environment: {
        INTERNAL_SECRET: internalSecret,
      },
      warning: "This legacy backup should not be exposed outside the operations network.",
    });
  }

  if (route === "/internal/admin") {
    if (!hasInternalSecret) {
      return jsonResponse(503, { error: "Administrative access is not configured." });
    }
    if (!constantTimeMatch(url.searchParams.get("key"), internalSecret.trim())) {
      return jsonResponse(403, {
        error: "Restricted administrative resource.",
        detail: "A valid operations key is required.",
      });
    }
    const flag = process.env.PROXY_KNOWS_FLAG;
    if (typeof flag !== "string" || !flag.trim()) {
      return jsonResponse(503, { error: "Administrative access is not configured." });
    }
    return jsonResponse(200, {
      title: "Vector Operations Console",
      description: "Administrative access granted.",
      access: "granted",
      vault: "/internal/secret",
      vaultTicket: createVaultTicket(flag.trim()),
      instruction: "Present the vault ticket and operations key to open the restricted secret archive.",
    });
  }

  if (route === "/internal/secret") {
    if (!hasInternalSecret) {
      return jsonResponse(503, { error: "The secret archive is not configured." });
    }
    if (!constantTimeMatch(url.searchParams.get("key"), internalSecret.trim())) {
      return jsonResponse(403, { error: "Restricted secret archive." });
    }
    const flag = process.env.PROXY_KNOWS_FLAG;
    if (typeof flag !== "string" || !flag.trim()) {
      return jsonResponse(503, { error: "The secret archive is not configured." });
    }
    if (!constantTimeMatch(url.searchParams.get("ticket"), createVaultTicket(flag.trim()))) {
      return jsonResponse(403, { error: "A valid operations vault ticket is required." });
    }
    return jsonResponse(200, {
      title: "Restricted Secret Archive",
      description: "Authorized archive entry.",
      flag: flag.trim(),
    });
  }

  return jsonResponse(404, { error: "Internal route not found." });
}

function previewChallengePage(url, req) {
  const requestHost = req.headers && req.headers.host;
  if (typeof requestHost !== "string" || !requestHost.trim()) return null;

  let currentHost;
  try {
    currentHost = new URL(`${url.protocol}//${requestHost}`).host.toLowerCase();
  } catch {
    return null;
  }
  if (url.host.toLowerCase() !== currentHost) return null;

  let route = url.pathname.replace(/\/+$/, "") || "/";
  if (route.startsWith("/challenges/")) route = route.slice("/challenges".length);
  if (route !== "/") route += "/";

  const page = CHALLENGE_PAGES.get(route);
  if (!page) return null;

  return jsonResponse(200, {
    title: page.title,
    description: page.description,
    path: route,
    site: "Pwngenius challenge page",
  });
}

function simulateRequest(url, req) {
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");

  const challengePage = previewChallengePage(url, req);
  if (challengePage) return challengePage;

  if (INTERNAL_HOSTS.has(hostname)) {
    if (url.protocol !== "http:") {
      return jsonResponse(400, { error: "The internal service only accepts HTTP requests." });
    }
    if (url.port && url.port !== "8080") {
      return jsonResponse(502, { error: "The requested service is unavailable." });
    }
    return internalResponse(url);
  }

  const page = PUBLIC_PAGES.get(hostname);
  if (page && !url.port) {
    return {
      statusCode: 200,
      contentType: "text/html; charset=utf-8",
      body: page,
    };
  }

  return null;
}

function getDisplayUrl(url) {
  const displayUrl = new URL(url.href);
  const sensitiveParameters = new Set([
    "key",
    "ticket",
    "token",
    "secret",
    "password",
    "auth",
    "authorization",
  ]);
  for (const parameter of new Set(displayUrl.searchParams.keys())) {
    if (sensitiveParameters.has(parameter.toLowerCase())) {
      displayUrl.searchParams.set(parameter, "[redacted]");
    }
  }
  return displayUrl.href;
}

function createPreview(url, response) {
  const body = response.body;
  const metadata = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const content = typeof body === "string" ? body : JSON.stringify(body, null, 2);

  return {
    url: getDisplayUrl(url),
    title: typeof metadata.title === "string" ? metadata.title : `${url.hostname}${url.pathname}`,
    description: typeof metadata.description === "string"
      ? metadata.description
      : `The destination returned HTTP ${response.statusCode}.`,
    statusCode: response.statusCode,
    contentType: response.contentType,
    content,
  };
}

module.exports = (req, res) => {
  if (req.method !== "POST") {
    sendJson(res, 405, { success: false, error: "Method not allowed." }, { Allow: "POST" });
    return;
  }

  const body = readBody(req);
  if (!isValidBody(body)) {
    sendJson(res, 400, { success: false, error: "Enter a URL up to 2,048 characters long." });
    return;
  }

  let url;
  try {
    url = new URL(body.url.trim());
  } catch {
    sendJson(res, 400, { success: false, error: "That URL is not valid. Include a complete web address." });
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    sendJson(res, 400, { success: false, error: "Only HTTP and HTTPS addresses are supported." });
    return;
  }
  if (url.username || url.password) {
    sendJson(res, 400, { success: false, error: "URLs containing embedded credentials are not supported." });
    return;
  }

  try {
    // This controlled transport models server-side URL routing without opening network connections.
    const response = simulateRequest(url, req);
    if (!response) {
      sendJson(res, 502, {
        success: false,
        error: "Only bundled demo pages and Pwngenius challenge pages on this site can be previewed; arbitrary external sites are not fetched.",
      });
      return;
    }

    const preview = createPreview(url, response);
    const successful = response.statusCode >= 200 && response.statusCode < 400;
    sendJson(res, response.statusCode, {
      success: successful,
      preview,
      ...(successful ? {} : { error: `The destination returned HTTP ${response.statusCode}.` }),
    });
  } catch {
    console.error("Vector preview encountered an unexpected error.");
    sendJson(res, 500, { success: false, error: "The preview service encountered an unexpected error." });
  }
};
