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

The first version of this plan was mostly dates and swimlanes. After the last review, I added a little more room for the work that happens between milestones: copy review, handoffs, and a calmer archive migration.

Milestone one is still the migration review. Daniel will coordinate with the product team, while Alex checks the release notes and the design team closes out the remaining copy.

I compared the export ledger with the current workspace before the planning meeting. The working sheet had four source keys in the same section: note_7f3a91c2, note_85ad034e, draft_6e2b91af, and note_41b8e3d0. The meeting recap and research snapshot both have current destinations. One older narrative copy still has no matching row in the new index; the only initials on its receipt are S.M. I left it in the reconciliation queue for the next archive pass.

Planning notes
• Confirm retention wording with Legal before the review closes.
• Keep the migration follow-up separate from the launch checklist.
• Revisit the dates after the research readout lands.`,
    author: "Daniel Carter",
    ownerId: "usr_daniel_carter",
    sharedWith: [CURRENT_USER_ID],
    modifiedAt: "2025-11-23T15:10:00.000Z",
    summary: "Quarterly planning notes and team follow-ups",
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
    id: "note_04e83ca1",
    title: "November Release Checklist",
    content: `Release prep — week 48

Before the team freezes the build:
• Check the onboarding copy against the latest design file.
• Ask support to review the updated help-center links.
• Confirm the empty state still reads well on a smaller screen.

The release note can stay short. Call out the search improvements, the quieter notification defaults, and the small accessibility fixes. Alex will do one final pass after Thursday's check-in.`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-11-30T16:35:00.000Z",
    summary: "Final checks before the release freeze",
    section: "notes",
  },
  {
    id: "note_5bd421fc",
    title: "Editorial Calendar",
    content: `December planning

Week one — the new workspace tour
Week two — a short piece about making room for unfinished ideas
Week three — customer story, pending approval

Keep the schedule flexible around the holiday break. Maya can share the interview selects once the final transcript has been checked. The design team prefers a day between the draft and the review rather than a same-day handoff.`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-11-28T11:14:00.000Z",
    summary: "A flexible plan for December stories",
    section: "notes",
  },
  {
    id: "note_2cc8b0d1",
    title: "Interview Debrief",
    content: `Notes from the Thursday sessions

Participants used the search field in different ways: some started with a person, others remembered a phrase from the note itself. Everyone liked seeing who last touched a shared document.

Follow-up questions
• What makes an older note feel easy to return to?
• Which details belong in a preview, and which belong in the note?
• Would a quieter archive help people trust that nothing is lost?`,
    author: "Maya Chen",
    ownerId: "usr_maya_chen",
    sharedWith: [CURRENT_USER_ID],
    modifiedAt: "2025-11-26T14:52:00.000Z",
    summary: "Patterns from the latest user interviews",
    section: "shared",
  },
  {
    id: "note_e28bd410",
    title: "Customer Feedback Synthesis",
    content: `Themes to carry into planning

People appreciate a workspace that feels predictable without forcing every thought into a folder up front. Search is useful when it recognizes a remembered phrase, not just a perfect title.

Three practical improvements:
• Make shared ownership easier to understand.
• Keep archived work available without crowding the daily list.
• Use clearer language for notes that are still in progress.

These are early themes, not a final ranking. Recheck them after the next round of interviews.`,
    author: "Alex Morgan",
    ownerId: CURRENT_USER_ID,
    modifiedAt: "2025-11-22T09:18:00.000Z",
    summary: "A few patterns from recent feedback",
    section: "notes",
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
