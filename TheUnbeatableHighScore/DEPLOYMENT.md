# The Unbeatable High Score deployment

The challenge is served as a static page at `/TheUnbeatableHighScore/`. Its APIs are isolated under `/api/challenges/the-unbeatable-high-score/`; the score endpoint intentionally accepts the browser-submitted score without validating gameplay.

## Vercel configuration

Set `UNBEATABLE_HIGH_SCORE_FLAG` in the Vercel project's Settings → Environment Variables. The serverless submit function reads it only when a submitted score is 10,000 or more. There is no client-side flag or local fallback.

Leaderboard persistence is optional. For persistent player entries, create an Upstash Redis database and set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel. The challenge uses Upstash's REST API directly, so it does not require a filesystem, local database, or extra package. Without these values, the leaderboard displays the bundled demo scores and submissions are still accepted; they are not persisted between requests. A storage outage does not prevent an eligible score from receiving the configured flag.

For local development, create a root `.env.local` (ignored by Git) with the same variables, then run `vercel dev` to serve the static site and API functions together. Set a testing-only value for `UNBEATABLE_HIGH_SCORE_FLAG`; never place a production flag in client files or static assets.

## Routes

- `GET /api/challenges/the-unbeatable-high-score/leaderboard`
- `POST /api/challenges/the-unbeatable-high-score/submit`
