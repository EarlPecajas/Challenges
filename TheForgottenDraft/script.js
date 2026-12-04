const noteList = document.querySelector("#note-list");
const noteCount = document.querySelector("#note-count");
const overviewNoteCount = document.querySelector("#overview-note-count");
const overviewSharedCount = document.querySelector("#overview-shared-count");
const listEmpty = document.querySelector("#list-empty");
const listHeading = document.querySelector("#list-heading");
const listDescription = document.querySelector("#list-description");
const viewHeading = document.querySelector("#view-heading");
const editorEmpty = document.querySelector("#editor-empty");
const noteEditor = document.querySelector("#note-editor");
const noteForm = document.querySelector("#note-form");
const noteTitle = document.querySelector("#note-title");
const noteContent = document.querySelector("#note-content");
const noteAuthor = document.querySelector("#note-author");
const authorAvatar = document.querySelector("#author-avatar");
const noteModified = document.querySelector("#note-modified");
const noteLocation = document.querySelector("#note-location");
const noteAccess = document.querySelector("#note-access");
const saveStatus = document.querySelector("#save-status");
const saveState = document.querySelector(".save-state");
const saveButton = document.querySelector("#save-note");
const flagActions = document.querySelector("#flag-actions");
const searchInput = document.querySelector("#search");
const toast = document.querySelector("#toast");

const storageKey = "draftspace.localNotes.v1";
const headings = {
  home: ["Good afternoon, Alex", "Pick up where you left off.", "Home"],
  notes: ["Your notes", "Everything you're working on.", "My Notes"],
  shared: ["Shared with you", "Notes your team has shared.", "Shared Notes"],
  archived: ["Your archive", "A quiet place for older notes.", "Archived"],
};

let notes = [];
let localChanges = {};
let localDrafts = [];
let currentNote = null;
let currentView = "home";
let activeNoteId = null;
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 3600);
}

function readLocalNotes() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) {
    return { changes: {}, drafts: [] };
  }

  const parsed = JSON.parse(saved);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Saved DraftSpace notes could not be read.");
  }

  return {
    changes: parsed.changes && typeof parsed.changes === "object" && !Array.isArray(parsed.changes)
      ? parsed.changes
      : {},
    drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
  };
}

function persistLocalNotes() {
  localStorage.setItem(storageKey, JSON.stringify({
    changes: localChanges,
    drafts: localDrafts,
  }));
}

async function requestJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("DraftSpace returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(result.error || `The request failed (${response.status}).`);
  }

  return result;
}

function dateLabel(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function authorInitials(author) {
  return author.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
}

function visibleNotes() {
  const allNotes = [...localDrafts, ...notes].map((note) => {
    const change = localChanges[note.id];
    return change ? { ...note, ...change } : note;
  });
  const query = searchInput.value.trim().toLowerCase();

  return allNotes.filter((note) => {
    const matchesView = currentView === "home"
      || (currentView === "notes" && note.editable && note.section === "notes")
      || (currentView === "shared" && note.section === "shared")
      || (currentView === "archived" && note.section === "archived");
    const matchesSearch = !query
      || `${note.title} ${note.summary} ${note.author}`.toLowerCase().includes(query);
    return matchesView && matchesSearch;
  }).sort((left, right) => new Date(right.modifiedAt) - new Date(left.modifiedAt));
}

function renderNoteList() {
  const visible = visibleNotes();
  noteList.replaceChildren();
  noteCount.textContent = `${visible.length} ${visible.length === 1 ? "note" : "notes"}`;
  listEmpty.hidden = visible.length > 0;
  noteList.hidden = visible.length === 0;

  for (const note of visible) {
    const item = document.createElement("button");
    item.className = `note-item${note.id === activeNoteId ? " selected" : ""}`;
    item.type = "button";
    item.dataset.noteId = note.id;
    item.dataset.section = note.section;
    item.setAttribute("aria-label", `${note.title}, by ${note.author}`);

    const titleRow = document.createElement("span");
    titleRow.className = "note-item-title-row";
    const title = document.createElement("span");
    title.className = "note-item-title";
    title.textContent = note.title || "Untitled note";
    const date = document.createElement("span");
    date.className = "note-item-date";
    date.textContent = dateLabel(note.modifiedAt);
    titleRow.append(title, date);

    const summary = document.createElement("span");
    summary.className = "note-item-summary";
    summary.textContent = note.summary || "No preview available";
    const author = document.createElement("span");
    author.className = "note-item-author";
    author.textContent = note.author;
    const tag = document.createElement("span");
    tag.className = `note-tag note-tag-${note.section}`;
    tag.textContent = note.section === "shared" ? "Shared"
      : note.section === "archived" ? "Archived" : "Personal";
    const footer = document.createElement("span");
    footer.className = "note-item-footer";
    footer.append(author, tag);
    item.append(titleRow, summary, footer);
    item.addEventListener("click", () => openNote(note.id));
    noteList.append(item);
  }
}

function renderOverviewStats() {
  overviewNoteCount.textContent = String(notes.length + localDrafts.length);
  overviewSharedCount.textContent = String(notes.filter((note) => note.section === "shared").length);
}

function updateView(view) {
  currentView = view;
  const [heading, description, breadcrumb] = headings[view];
  listHeading.textContent = heading;
  listDescription.textContent = description;
  viewHeading.textContent = breadcrumb;

  document.querySelectorAll(".nav-link").forEach((link) => {
    const active = link.dataset.view === view;
    link.classList.toggle("active", active);
    link.setAttribute("aria-pressed", String(active));
  });

  renderNoteList();
}

function setSaveStatus(status, unsaved = false) {
  saveStatus.textContent = status;
  saveState.classList.toggle("unsaved", unsaved);
}

function renderEditor(note) {
  currentNote = note;
  activeNoteId = note.id;
  editorEmpty.hidden = true;
  noteEditor.hidden = false;
  noteTitle.value = note.title || "";
  noteContent.value = note.content || "";
  noteAuthor.textContent = note.author;
  authorAvatar.textContent = authorInitials(note.author);
  noteModified.dateTime = note.modifiedAt;
  noteModified.textContent = dateLabel(note.modifiedAt);
  noteLocation.textContent = note.section === "shared" ? "Shared Notes"
    : note.section === "archived" ? "Archived"
      : note.editable ? "My Notes" : "Private draft";
  noteAccess.textContent = note.section === "private" ? "Private" : note.editable ? "Personal" : "Shared";

  const editable = Boolean(note.editable);
  noteTitle.disabled = !editable;
  noteContent.disabled = !editable;
  saveButton.disabled = !editable;
  saveButton.hidden = !editable;
  document.querySelector(".local-save-note").hidden = !editable;
  setSaveStatus("Saved");

  const hasFlag = /pwngenius\{[^}\r\n]+\}/i.test(note.content || "");
  flagActions.hidden = !hasFlag;
  renderNoteList();

  if (hasFlag) {
    showToast("Draft opened successfully.");
  }
}

async function openNote(noteId) {
  activeNoteId = noteId;
  renderNoteList();
  const localDraft = localDrafts.find((note) => note.id === noteId);
  if (localDraft) {
    const change = localChanges[noteId];
    renderEditor(change ? { ...localDraft, ...change } : localDraft);
    return;
  }

  setSaveStatus("Loading");

  try {
    const result = await requestJson(`/api/forgotten-draft/notes/${encodeURIComponent(noteId)}`);
    if (!result.note || typeof result.note.content !== "string") {
      throw new Error("This note could not be displayed.");
    }

    const change = localChanges[noteId];
    renderEditor(change ? { ...result.note, ...change } : result.note);
  } catch (error) {
    currentNote = null;
    activeNoteId = null;
    editorEmpty.hidden = false;
    noteEditor.hidden = true;
    setSaveStatus("Unavailable");
    showToast(error.message);
    console.error("Could not open the selected DraftSpace note:", error);
    renderNoteList();
  }
}

function createNote() {
  const note = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: "",
    content: "",
    author: "Alex Morgan",
    modifiedAt: new Date().toISOString(),
    summary: "A new note",
    section: "notes",
    editable: true,
  };
  localDrafts.unshift(note);
  renderOverviewStats();
  updateView("notes");
  renderEditor(note);
  noteTitle.focus();
}

function saveCurrentNote(event) {
  event.preventDefault();
  if (!currentNote || !currentNote.editable) {
    return;
  }

  const title = noteTitle.value.trim() || "Untitled note";
  const content = noteContent.value;
  const modifiedAt = new Date().toISOString();
  localChanges[currentNote.id] = {
    title,
    content,
    modifiedAt,
    summary: content.split(/\r?\n/).find((line) => line.trim()) || "No preview available",
  };

  try {
    persistLocalNotes();
  } catch (error) {
    setSaveStatus("Not saved", true);
    showToast("Your changes could not be saved in this browser.");
    console.error("Could not save the DraftSpace note locally:", error);
    return;
  }

  currentNote = { ...currentNote, ...localChanges[currentNote.id] };
  noteTitle.value = title;
  noteModified.dateTime = modifiedAt;
  noteModified.textContent = dateLabel(modifiedAt);
  setSaveStatus("Saved");
  renderNoteList();
  showToast("Note saved.");
}

async function copyFlag() {
  const match = noteContent.value.match(/pwngenius\{[^}\r\n]+\}/i);
  if (!match) {
    return;
  }

  try {
    await navigator.clipboard.writeText(match[0]);
    showToast("Flag copied to clipboard.");
  } catch (error) {
    showToast("Copy failed. Select the flag in the note to copy it.");
    console.error("Could not copy the DraftSpace flag:", error);
  }
}

async function loadNotes() {
  try {
    const localState = readLocalNotes();
    localChanges = localState.changes;
    localDrafts = localState.drafts;
    const result = await requestJson("/api/forgotten-draft/notes");
    if (!Array.isArray(result.notes)) {
      throw new Error("DraftSpace did not return a note list.");
    }

    notes = result.notes;
    renderOverviewStats();
    renderNoteList();
    const linkedNoteId = new URLSearchParams(window.location.search).get("note");
    if (linkedNoteId) {
      await openNote(linkedNoteId);
    }
  } catch (error) {
    noteList.replaceChildren();
    noteCount.textContent = "Could not load notes";
    listEmpty.hidden = true;
    noteList.hidden = false;
    const message = document.createElement("p");
    message.className = "loading-card";
    message.textContent = error.message;
    noteList.append(message);
    showToast(error.message);
    console.error("Could not load DraftSpace notes:", error);
  }
}

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => updateView(link.dataset.view));
});

document.querySelectorAll("#new-note, #mobile-new-note, #empty-new-note").forEach((button) => {
  button.addEventListener("click", createNote);
});

searchInput.addEventListener("input", renderNoteList);
noteForm.addEventListener("submit", saveCurrentNote);
noteTitle.addEventListener("input", () => setSaveStatus("Unsaved changes", true));
noteContent.addEventListener("input", () => setSaveStatus("Unsaved changes", true));
document.querySelector("#copy-flag").addEventListener("click", copyFlag);

loadNotes();
