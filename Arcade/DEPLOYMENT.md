# The Unbeatable High Score deployment

The challenge is served at `/Arcade/`. Its APIs are isolated under `/api/challenges/the-unbeatable-high-score/`; the score endpoint intentionally accepts the browser-submitted score without validating gameplay.

## Vercel configuration

Set `UNBEATABLE_HIGH_SCORE_FLAG` in the Vercel project's Settings → Environment Variables. The serverless submit function reads it only when a submitted score is 1,000,000,000 or more. There is no client-side flag or local fallback.

The leaderboard is intentionally static and requires no database configuration. Rank 1 is fixed at 999,999,999 points; rank 2 starts at 9,999 points and each following rank has a lower score. Submissions are inserted into the current page's rankings, with the player's row marked `THIS RUN`. These entries are session-only and reset to the fixed leaderboard after a refresh. A qualifying score can receive the flag without any storage service.

For local development, create a root `.env.local` (ignored by Git) with a testing-only `UNBEATABLE_HIGH_SCORE_FLAG`, then run `vercel dev` to serve the static site and API functions together. Never place a production flag in client files or static assets.

## Routes

- `GET /api/challenges/the-unbeatable-high-score/leaderboard`
- `POST /api/challenges/the-unbeatable-high-score/submit`
