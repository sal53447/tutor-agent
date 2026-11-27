summary: `scripts/smoke.mjs` uses `channel: "chrome"`, but Google Chrome is not installed on the dev server, so smoke and `npm run check` fail there as committed.

Workaround (lab only, card #10): `chromium.launch(process.env.SMOKE_CHROME ? { executablePath: process.env.SMOKE_CHROME, headless } : { channel: "chrome", headless })` with `SMOKE_CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`. A fix needs its own card.
