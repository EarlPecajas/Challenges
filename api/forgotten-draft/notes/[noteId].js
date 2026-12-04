const { getNoteById } = require("../../../TheForgottenDraft/server/notes");

function sendJson(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body));
}

module.exports = (req, res) => {
  if (req.method !== "GET") {
    sendJson(res, 405, { error: "Method not allowed." }, { Allow: "GET" });
    return;
  }

  const noteId = req.query && req.query.noteId;
  if (typeof noteId !== "string" || !/^(?:note|draft)_[a-f0-9]{8}$/.test(noteId)) {
    sendJson(res, 400, { error: "A valid note identifier is required." });
    return;
  }

  try {
    const note = getNoteById(noteId);
    if (!note) {
      sendJson(res, 404, { error: "Note not found." });
      return;
    }

    sendJson(res, 200, { note });
  } catch (error) {
    if (error.code !== "FLAG_NOT_CONFIGURED") {
      throw error;
    }

    console.error("FORGOTTEN_DRAFT_FLAG is not configured.");
    sendJson(res, 503, { error: "This note is temporarily unavailable." });
  }
};
