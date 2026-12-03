# The Lost Signal

Pwngenius challenge package: Web Exploitation, Easy, 30 points.

## Run locally

Requires Node.js 18 or newer. From this directory:

```powershell
$env:LOST_SIGNAL_FLAG = 'Pwngenius{your_flag}'
$env:LOST_SIGNAL_PATH = 'your-opaque-path-at-least-16-chars'
npm start
```

Open `http://localhost:3000/TheLostSignal`. Both values are required; neither has a code default. The original root route remains available locally.

`PORT` and `HOST` can also be set for the hosting environment. `LOST_SIGNAL_PATH` must be 16-128 letters, digits, underscores, or hyphens. Neither secret is included in the files served to the browser or committed in this package.

Run the HTTP workflow tests with `npm test`.

## Burp Suite verification

1. Configure the browser to proxy through Burp and open the landing page.
2. Enable Proxy interception, then click **GET THE FLAG**.
3. Forward the request if needed, and intercept the `/get-flag` response. Confirm it is `302 Found` and copy the path from its `Location` header.
4. Forward the response. The browser follows the redirect and reaches the decoy page.
5. Paste the copied path into the address bar on the same origin. The one-use chain cookie is cleared during the redirect to the decoy, so this direct request returns the flag.

If you do not forward the intercepted response, the browser has not received its cookie; visiting the copied path directly still returns the flag.

## Deploy to Vercel

The shared Vercel Node Function adapter and rewrites are at the repository root. The root build copies this challenge's landing page and stylesheet into the Vercel output directory.

1. Import the repository into Vercel and leave the project's **Root Directory** set to the repository root.
2. In **Project Settings → Environment Variables**, add `LOST_SIGNAL_FLAG` and `LOST_SIGNAL_PATH` as Secrets for Production (and Preview if needed). Use a path value of 16-128 letters, digits, underscores, or hyphens. Do not commit either value.
3. Deploy or redeploy after setting the variables. Open `https://<your-project>.vercel.app/TheLostSignal`.

The function is stateless, so it works across separate serverless invocations. Vercel's `Secure` cookie attribute is enabled automatically. For local Vercel routing, set `LOST_SIGNAL_FLAG` and `LOST_SIGNAL_PATH` in your shell or pull the project's environment with the Vercel CLI, then run `npx vercel dev` from the repository root. The regular `npm start` server remains available for local tests.

The hidden route is not in the landing page HTML, CSS, or client-side code; the Vercel function and rewrite configuration remain server-side. The challenge intentionally reveals the route in the `/TheLostSignal/get-flag` response's `Location` header, so it is visible in Burp and the browser's Network panel, but not in View Source or the page DOM.

### Adding another challenge path

Give each challenge its own URL prefix (for example, `/AnotherChallenge`) and its own frontend files and server-side routes. Add Vercel rewrites for that prefix before the legacy root rewrites, route its backend requests to a handler, and keep asset links, form actions, redirect locations, and cookie paths under that prefix. Configure unique environment variable names for each challenge's flag and secret path.
