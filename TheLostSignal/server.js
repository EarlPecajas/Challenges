const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PUBLIC_DIR = path.join(__dirname, "public");
const CHAIN_COOKIE = "lost_signal_chain";
const CHALLENGE_BASE_PATHS = ["/TheLostSignal", "/challenges/TheLostSignal"];

function readConfig(env = process.env) {
  const secretPath = env.LOST_SIGNAL_PATH || "";
  const flag = env.LOST_SIGNAL_FLAG || "";

  if (!secretPath) {
    throw new Error("LOST_SIGNAL_PATH must be set.");
  }
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(secretPath)) {
    throw new Error("LOST_SIGNAL_PATH must be 16-128 letters, digits, underscores, or hyphens.");
  }
  if (!flag.trim()) {
    throw new Error("LOST_SIGNAL_FLAG must be set.");
  }

  return { secretPath, flag };
}

function sendAsset(res, fileName, contentType) {
  fs.readFile(path.join(PUBLIC_DIR, fileName), (error, content) => {
    if (error) {
      console.error("Unable to read a challenge page:", error.message);
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("The challenge page could not be loaded.");
      return;
    }

    res.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": contentType,
    });
    res.end(content);
  });
}

function sendNotFound(res) {
  res.writeHead(404, {
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
  });
  res.end("Not found.");
}

function sendMethodNotAllowed(res) {
  res.writeHead(405, { Allow: "GET", "Cache-Control": "no-store" });
  res.end();
}

function handleGetFlag(req, res, config = readConfig(), basePath = "") {
  if (req.method !== "GET") {
    sendMethodNotAllowed(res);
    return;
  }

  const hiddenPath = `${basePath}/hidden/access/${config.secretPath}`;
  const cookiePath = `Path=${hiddenPath}`;
  const secureCookie =
    process.env.NODE_ENV === "production" || process.env.VERCEL === "1" ? "; Secure" : "";

  res.writeHead(302, {
    "Cache-Control": "no-store",
    Location: hiddenPath,
    "Set-Cookie": `${CHAIN_COOKIE}=1; ${cookiePath}; HttpOnly; SameSite=Lax; Max-Age=60${secureCookie}`,
  });
  res.end();
}

function handleHiddenAccess(
  req,
  res,
  config = readConfig(),
  requestedSecret = config.secretPath,
  basePath = "",
) {
  if (req.method !== "GET") {
    sendMethodNotAllowed(res);
    return;
  }

  if (requestedSecret !== config.secretPath) {
    sendNotFound(res);
    return;
  }

  const hiddenPath = `${basePath}/hidden/access/${config.secretPath}`;
  const cookiePath = `Path=${hiddenPath}`;
  const secureCookie =
    process.env.NODE_ENV === "production" || process.env.VERCEL === "1" ? "; Secure" : "";
  const cookies = req.headers.cookie || "";
  const followedRedirect = new RegExp(`(?:^|;\\s*)${CHAIN_COOKIE}=1(?:;|$)`).test(cookies);

  if (followedRedirect) {
    res.writeHead(302, {
      "Cache-Control": "no-store",
      Location: `${basePath}/not-here`,
      "Set-Cookie": `${CHAIN_COOKIE}=; ${cookiePath}; HttpOnly; SameSite=Lax; Max-Age=0${secureCookie}`,
    });
    res.end();
    return;
  }

  res.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
  });
  res.end(config.flag);
}

function handleRequest(req, res, config = readConfig()) {
  const requestPath = (req.url || "/").split("?")[0];

  if (req.method !== "GET") {
    sendMethodNotAllowed(res);
    return;
  }

  const basePath = CHALLENGE_BASE_PATHS.find(
    (prefix) => requestPath === prefix || requestPath.startsWith(`${prefix}/`),
  ) || "";
  const routePath = basePath ? requestPath.slice(basePath.length) || "/" : requestPath;
  const hiddenPath = `${basePath}/hidden/access/${config.secretPath}`;

  if (routePath === "/") {
    sendAsset(res, "index.html", "text/html; charset=utf-8");
    return;
  }

  if (routePath === "/styles.css") {
    sendAsset(res, "styles.css", "text/css; charset=utf-8");
    return;
  }

  if (routePath === "/get-flag") {
    handleGetFlag(req, res, config, basePath);
    return;
  }

  if (routePath === `/hidden/access/${config.secretPath}`) {
    handleHiddenAccess(req, res, config, config.secretPath, basePath);
    return;
  }

  if (routePath === "/not-here") {
    sendAsset(res, "not-here.html", "text/html; charset=utf-8");
    return;
  }

  sendNotFound(res);
}

function createServer(config = readConfig()) {
  return http.createServer((req, res) => {
    handleRequest(req, res, config);
  });
}

if (require.main === module) {
  const server = createServer();
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || "0.0.0.0";

  server.listen(port, host, () => {
    console.log(`The Lost Signal is listening on http://${host}:${port}`);
  });
}

module.exports = { createServer, handleGetFlag, handleHiddenAccess, handleRequest, readConfig };
