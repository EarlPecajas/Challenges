const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const listHandler = require("../../api/forgotten-draft/notes");
const noteHandler = require("../../api/forgotten-draft/notes/[noteId]");
const { TARGET_NOTE_ID } = require("../server/notes");

function invoke(handler, method, noteId) {
  const response = {
    statusCode: 0,
    headers: {},
    body: "",
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      Object.assign(this.headers, headers);
    },
    end(body = "") {
      this.body = body.toString();
    },
  };

  handler({ method, query: noteId === undefined ? {} : { noteId } }, response);
  return response;
}

function json(response) {
  return JSON.parse(response.body);
}

test("the notes API lists the current workspace without returning private drafts", () => {
  const response = invoke(listHandler, "GET");
  const result = json(response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(result.currentUser, "Alex Morgan");
  assert.equal(result.notes.length, 9);
  assert.ok(result.notes.some((note) => note.title === "Meeting Notes"));
  assert.ok(result.notes.some((note) => note.title === "Project Roadmap"));
  assert.ok(result.notes.some((note) => note.title === "Research Ideas"));
  assert.ok(result.notes.some((note) => note.title === "Interview Debrief"));
  assert.ok(result.notes.some((note) => note.title === "Customer Feedback Synthesis"));
  assert.equal(result.notes.some((note) => note.title === "Untitled Draft"), false);
  assert.doesNotMatch(response.body, /draft_[a-f0-9]{8}|pwngenius\s*\{/i);
});

test("a note identifier retrieves another user's private note and injects its flag server-side", () => {
  const previousFlag = process.env.FORGOTTEN_DRAFT_FLAG;
  const testFlag = "pwngenius{forgotten_draft_test_only}";
  process.env.FORGOTTEN_DRAFT_FLAG = testFlag;

  try {
    const response = invoke(noteHandler, "GET", TARGET_NOTE_ID);
    const result = json(response);

    assert.equal(response.statusCode, 200);
    assert.equal(result.note.title, "Untitled Draft");
    assert.equal(result.note.author, "Sarah Mitchell");
    assert.equal(result.note.editable, false);
    assert.ok(result.note.content.includes(testFlag));
    assert.equal(response.headers["Cache-Control"], "no-store");
  } finally {
    if (previousFlag === undefined) {
      delete process.env.FORGOTTEN_DRAFT_FLAG;
    } else {
      process.env.FORGOTTEN_DRAFT_FLAG = previousFlag;
    }
  }
});

test("missing and malformed identifiers return distinct errors", () => {
  const malformed = invoke(noteHandler, "GET", "not-a-note");
  assert.equal(malformed.statusCode, 400);
  assert.equal(json(malformed).error, "A valid note identifier is required.");

  const missing = invoke(noteHandler, "GET", "note_00000000");
  assert.equal(missing.statusCode, 404);
  assert.equal(json(missing).error, "Note not found.");
});

test("unsupported methods are rejected and missing flag configuration stays server-side", () => {
  const listMethod = invoke(listHandler, "POST");
  assert.equal(listMethod.statusCode, 405);
  assert.equal(listMethod.headers.Allow, "GET");

  const noteMethod = invoke(noteHandler, "POST", TARGET_NOTE_ID);
  assert.equal(noteMethod.statusCode, 405);
  assert.equal(noteMethod.headers.Allow, "GET");

  const previousFlag = process.env.FORGOTTEN_DRAFT_FLAG;
  delete process.env.FORGOTTEN_DRAFT_FLAG;
  try {
    const response = invoke(noteHandler, "GET", TARGET_NOTE_ID);
    assert.equal(response.statusCode, 503);
    assert.equal(json(response).error, "This note is temporarily unavailable.");
    assert.doesNotMatch(response.body, /pwngenius\s*\{/i);
  } finally {
    if (previousFlag !== undefined) {
      process.env.FORGOTTEN_DRAFT_FLAG = previousFlag;
    }
  }
});

test("the static build excludes the target identifier, flag, and server-side note data", () => {
  const output = path.resolve(__dirname, "..", "..", "dist", "TheForgottenDraft");
  const assets = ["index.html", "style.css", "script.js"];

  for (const filename of assets) {
    const contents = fs.readFileSync(path.join(output, filename), "utf8");
    assert.doesNotMatch(contents, /(?:note|draft)_[a-f0-9]{8}|pwngenius\s*\{|FORGOTTEN_DRAFT_FLAG/i);
    assert.doesNotMatch(contents, /flag-actions|copy-flag|URLSearchParams/i);
  }

  assert.equal(fs.existsSync(path.join(output, "server")), false);
});

test("Vercel publishes the challenge alias and keeps the API on its root route", () => {
  const vercel = JSON.parse(fs.readFileSync(
    path.resolve(__dirname, "..", "..", "vercel.json"),
    "utf8",
  ));

  assert.ok(vercel.redirects.some((route) => route.source === "/challenges/TheForgottenDraft/"));
  assert.ok(vercel.rewrites.some((route) => route.source === "/TheForgottenDraft/"));
});
