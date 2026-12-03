# Pwngenius Challenges

Each challenge has its own folder at the repository root:

- `TheLostSignal/`
- `SantasUntouchableGift/`

Vercel builds static files from both challenge folders into `dist/`. Shared deployment configuration and the serverless adapter remain at the repository root.

## Local checks

Requires Node.js 18 or newer.

```powershell
npm test
npm run build
```

The Santa mini-game is static. After building, serve the output with:

```powershell
python -m http.server 8000 --directory dist
```

Then open `http://localhost:8000/SantasUntouchableGift/`.

For the full Lost Signal backend flow, configure `LOST_SIGNAL_FLAG` and `LOST_SIGNAL_PATH`, then run:

```powershell
npm --prefix TheLostSignal start
```

Open `http://localhost:3000/TheLostSignal`.

## Vercel

Keep the Vercel project Root Directory at the repository root. `vercel.json` runs `npm run build`, publishes `dist/`, and routes both challenge prefixes. Configure `LOST_SIGNAL_FLAG` and `LOST_SIGNAL_PATH` in Vercel as sensitive environment variables; never commit them.

Production URLs:

- `/TheLostSignal/`
- `/SantasUntouchableGift/`

The earlier `/challenges/...` URLs remain available as aliases.
