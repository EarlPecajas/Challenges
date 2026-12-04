const { findUserForLogin } = require("../../TheWrongAccount/server/database");

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function isLoginBody(body) {
  return body !== null
    && typeof body === "object"
    && !Array.isArray(body)
    && typeof body.username === "string"
    && body.username.trim().length > 0
    && body.username.length <= 128
    && typeof body.password === "string"
    && body.password.length > 0
    && body.password.length <= 256;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed." }, { Allow: "POST" });
    return;
  }

  if (!isLoginBody(req.body)) {
    sendJson(res, 400, { error: "Enter a username and password." });
    return;
  }

  let user;
  try {
    user = await findUserForLogin(req.body.username, req.body.password);
  } catch (error) {
    console.error("Wrong Account login query failed.", error);
    sendJson(res, 400, { error: "The sign-in request could not be processed." });
    return;
  }

  if (!user) {
    sendJson(res, 401, { error: "The username or password is incorrect." });
    return;
  }

  const account = {
    username: user.username,
    name: user.displayName,
    role: user.role,
    title: user.title,
    department: user.department,
    employeeId: user.employeeId,
  };

  if (user.username.toLowerCase() === "johnhackerdoe") {
    const flag = process.env.WRONG_ACCOUNT_FLAG;
    if (!flag) {
      sendJson(res, 503, { error: "The challenge flag is not configured." });
      return;
    }

    sendJson(res, 200, {
      authenticated: true,
      account,
      notice: "Your account has access to a restricted project record.",
      flag,
    });
    return;
  }

  sendJson(res, 200, {
    authenticated: true,
    account,
    notice: "Your workspace is ready.",
  });
};
