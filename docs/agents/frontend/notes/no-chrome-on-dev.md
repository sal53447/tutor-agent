summary: The dev server has no Google Chrome, so smoke.mjs (`channel: "chrome"`) fails; Playwright's cached Chromium at ~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome works via executablePath.

- Found 2026-11-27 on card #3. CLAUDE.md names /usr/bin/google-chrome; it doesn't exist.
- The PoC added `CHROME=<path>` → `executablePath` in smoke.mjs; with it `npm run check` passes.
