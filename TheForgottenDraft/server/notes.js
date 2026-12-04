const CURRENT_USER_ID = "usr_alex_morgan";
const TARGET_NOTE_ID = "draft_6e2b91af";

const notes = [
  {
    id: "note_7f3a91c2",
    title: "Meeting Notes",
    content: `Weekly product sync

• The onboarding flow is ready for another round of copy review.
• Alex will share the updated timeline with the design team on Thursday.
• Keep the first-run checklist short and make the empty state useful.

Next check-in: Tuesday, 10:30 AM`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-11-18T10:42:00.000Z",
    summary: "Weekly product sync and follow-ups",
    section: "notes",
  },
  {
    id: "note_c28d04a6",
    title: "Project Roadmap",
    content: `Q1 planning notes

The first milestone is a quieter, more reliable archive migration. Daniel will coordinate the export review with the product team.

Handoff detail: while reconciling Sarah's old narrative drafts, I found an export receipt for the unfinished version. Its archive reference is draft_6e2b91af; the index still points to the pre-migration copy.

Open questions
• Confirm retention wording with Legal.
• Keep the private-draft cleanup out of the launch checklist until the audit is complete.`,
    author: "Daniel Carter",
    ownerId: "usr_daniel_carter",
    sharedWith: [CURRENT_USER_ID],
    modifiedAt: "2025-11-21T15:10:00.000Z",
    summary: "Milestones and archive migration notes",
    section: "shared",
  },
  {
    id: "note_41b8e3d0",
    title: "Sprint Retrospective",
    content: `What went well

The handoff between research and design was much smoother this cycle. The smaller review groups also made decisions easier to track.

To try next sprint
• Add a short release note to each handoff.
• Leave a little more room for copy review.`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-11-24T09:05:00.000Z",
    summary: "A few notes for the next sprint",
    section: "notes",
  },
  {
    id: "note_85ad034e",
    title: "Research Ideas",
    content: `Early interview themes

People want a calm place to capture thoughts without deciding where everything belongs right away.

Possible follow-up:
• Compare how people return to drafts after a long break.
• Ask what makes a note feel safe to keep private.`,
    author: "Emily Parker",
    ownerId: "usr_emily_parker",
    sharedWith: [CURRENT_USER_ID],
    modifiedAt: "2025-11-25T13:28:00.000Z",
    summary: "Themes from recent user interviews",
    section: "shared",
  },
  {
    id: "note_b41d7a29",
    title: "Weekend Reading List",
    content: `Books and essays to come back to

• The Art of Noticing — Rob Walker
• A short essay on keeping a commonplace book
• The design history of the index card`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-10-30T17:16:00.000Z",
    summary: "A small list for a slower weekend",
    section: "archived",
  },
  {
    id: TARGET_NOTE_ID,
    title: "Untitled Draft",
    content: `An unfinished note by Sarah Mitchell.

I keep coming back to the same sentence, then closing the page before I can finish it. Maybe the right ending will feel obvious after some time away.

For now, leave this where it is.`,
    author: "Sarah Mitchell",
    ownerId: "usr_sarah_mitchell",
    modifiedAt: "2025-09-12T22:41:00.000Z",
    summary: "An unfinished personal draft",
    section: "private",
    flagEnvironmentVariable: "FORGOTTEN_DRAFT_FLAG",
  },
  {
    id: "note_d9302ac7",
    title: "Personal Journal",
    content: `A few lines from a quiet Sunday.

Remember to take the long way home when the weather is kind, and to write down the small details before the week gets busy.`,
    author: "Sarah Mitchell",
    ownerId: "usr_sarah_mitchell",
    modifiedAt: "2025-09-09T19:02:00.000Z",
    summary: "A short personal entry",
    section: "private",
  },
];

function listVisibleNotes() {
  return notes
    .filter((note) => note.ownerId === CURRENT_USER_ID
      || (note.sharedWith || []).includes(CURRENT_USER_ID))
    .map((note) => ({
      id: note.id,
      title: note.title,
      author: note.author,
      modifiedAt: note.modifiedAt,
      summary: note.summary,
      section: note.section,
      editable: note.ownerId === CURRENT_USER_ID,
    }));
}

function getNoteById(noteId) {
  const record = notes.find((note) => note.id === noteId);
  if (!record) {
    return null;
  }

  const {
    ownerId,
    sharedWith,
    flagEnvironmentVariable,
    ...note
  } = record;

  if (flagEnvironmentVariable) {
    const flag = process.env[flagEnvironmentVariable];
    if (typeof flag !== "string" || !flag.trim()) {
      const error = new Error("The challenge flag is not configured.");
      error.code = "FLAG_NOT_CONFIGURED";
      throw error;
    }

    note.content = `${note.content}\n\n${flag.trim()}`;
  }

  return { ...note, editable: ownerId === CURRENT_USER_ID };
}

module.exports = {
  CURRENT_USER_ID,
  TARGET_NOTE_ID,
  getNoteById,
  listVisibleNotes,
};
