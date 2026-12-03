const { handleGetFlag, handleHiddenAccess, readConfig } = require("../server");

module.exports = (req, res) => {
  const route = req.query && req.query.route;
  const secret = req.query && req.query.secret;
  const config = readConfig();

  if (route === "get-flag") {
    handleGetFlag(req, res, config, "/TheLostSignal");
    return;
  }

  if (route === "hidden" && typeof secret === "string") {
    handleHiddenAccess(req, res, config, secret, "/TheLostSignal");
    return;
  }

  res.writeHead(404, {
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
  });
  res.end("Not found.");
};
