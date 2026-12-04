# The Wrong Account deployment

The login API uses a challenge-specific, in-memory SQLite database. It is initialized by the serverless function and requires no hosted database, persistent filesystem, or database credentials.

Set `WRONG_ACCOUNT_FLAG` in the Vercel project's environment variables before deployment. For local Vercel development, set it in an ignored `.env.local` file in the repository root. The API returns this value only after authentication selects the intended employee account; the static site does not contain it.

Install dependencies with `npm install`, then run `npm test` to build the site and execute the challenge tests.
