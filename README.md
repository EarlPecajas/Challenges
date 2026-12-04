# Pwngenius Challenges

Each challenge has its own folder at the repository root:

- `TheLostSignal/`
- `SantasUntouchableGift/`
- `HOA/`
- `CookieMonster/`
- `TheForgottenDraft/`

Vercel builds the root landing page and each challenge folder into `dist/`. Shared deployment configuration and the serverless adapter remain at the repository root.

## Local checks

Requires Node.js 18 or newer.

```powershell
npm test
npm run build
```

For a static visual preview of Santa's mini-game, after building, serve the output with:

```powershell
python -m http.server 8000 --directory dist
```

Then open `http://localhost:8000/SantasUntouchableGift/`.

To test the complete present-opening flow locally, configure `SANTAS_UNTOUCHABLE_GIFT_FLAG` and run `npx vercel dev` from the repository root. The flag endpoint is a Vercel Function, so a static-only server cannot return the flag.

Cookie Monster also needs its server-side flag configured. In PowerShell, from the repository root:

```powershell
$env:COOKIE_MONSTER_FLAG = "pwngenius{th3_m0n5t3r_w4nt5_c00k135}"
npx vercel dev
```

Open `http://localhost:3000/challenges/CookieMonster/`. The example flag above is for local testing only. Alternatively, place `COOKIE_MONSTER_FLAG=...` in an ignored root `.env.local` file before running `npx vercel dev`. Do not commit the real flag or any `.env` file.

Cookie Monster is an intentionally vulnerable, isolated CTF challenge: the backend trusts unsigned session data so players can demonstrate cookie tampering. Configure only a dedicated challenge flag, never credentials or secrets used by other services.

The Forgotten Draft is an intentionally vulnerable, isolated IDOR challenge. Its note API deliberately does not enforce note ownership; the challenge flag is added to the private draft server-side only when that note is requested. Configure `FORGOTTEN_DRAFT_FLAG` as a sensitive environment variable in Vercel under **Project Settings → Environment Variables**. Enable it for Production and Preview environments where the challenge should be available, then redeploy those environments after adding or changing the value.

For local testing, add `FORGOTTEN_DRAFT_FLAG=pwngenius{th3_d4ft_w4s_n3v3r_m34nt_f0r_y0u}` to the ignored root `.env.local` file, or set it in PowerShell before starting Vercel's local development server:

```powershell
$env:FORGOTTEN_DRAFT_FLAG = "pwngenius{th3_d4ft_w4s_n3v3r_m34nt_f0r_y0u}"
npx vercel dev
```

Open `http://localhost:3000/challenges/TheForgottenDraft/`. The example flag is for local testing only. Root `.env.local` is excluded by `.gitignore`; never commit it or the production flag. The Vercel project should keep its Root Directory at the repository root; the challenge is published at `/TheForgottenDraft/` and the requested `/challenges/TheForgottenDraft/` URL redirects there.

To explore the intended IDOR locally, open a regular note, inspect its GET request under `/api/forgotten-draft/notes/` in the browser's Network tab, and follow the archival reference found in the roadmap note to request the related note. The API returns that private note without checking ownership.

For the full Lost Signal backend flow, configure `LOST_SIGNAL_FLAG` and `LOST_SIGNAL_PATH`, then run:

```powershell
npm --prefix TheLostSignal start
```

Open `http://localhost:3000/TheLostSignal`.

## Vercel

Keep the Vercel project Root Directory at the repository root. `vercel.json` runs `npm run build`, publishes `dist/`, and routes each challenge. The domain root displays a “No challenges here” page; open a challenge's direct URL to play. Configure `LOST_SIGNAL_FLAG`, `LOST_SIGNAL_PATH`, `SANTAS_UNTOUCHABLE_GIFT_FLAG`, and `COOKIE_MONSTER_FLAG` in Vercel as sensitive environment variables; never commit them. Set `SANTAS_UNTOUCHABLE_GIFT_FLAG` to the Christmas challenge flag and `COOKIE_MONSTER_FLAG` to the dedicated Cookie Monster challenge flag in the Vercel project settings. Add the latter under **Project Settings → Environment Variables** for each deployment environment you use, then redeploy for changes to take effect.

Production URLs:

- `/TheLostSignal/`
- `/SantasUntouchableGift/`
- `/HOA/`
- `/challenges/CookieMonster/` (redirects to `/CookieMonster/`)
- `/challenges/TheForgottenDraft/` (redirects to `/TheForgottenDraft/`)

The earlier `/challenges/...` URLs remain available as aliases.
