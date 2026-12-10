# RUWIKI analytics interface

Static interface hosted on GitHub Pages. No provider credentials, account balances,
traffic reports, subscriber counts, or saved reports are included in this repository.

The existing private server handles authentication and data collection. Sign-in uses
an existing authenticated session, a single-use authorization code bound to a PKCE
challenge, and a one-hour read-only browser token. A restart of the server expires
active tokens. The browser token is held only in the current tab's session storage.

Every Refresh click creates a new request. Responses are checked against the exact
page, dates, method and request ID. Switching filters clears the displayed result.
Missing archive data is shown explicitly and is never fabricated.

The browser-agent and native DataLens methods still run in the original DataLens
interface; they are not silently replaced with API results. ClickHouse remains a
separate source with its own completeness and robot-filter limitations.

## Deploy

Run `node test.mjs` before pushing to main. GitHub Pages publishes the static files
directly from main (root). There are no build-time secrets or external CDN scripts.

## Check

`node test.mjs`

Public UI code is not a grant of access to private analytics. API routes require an
active login. Never add real reports, keys, access tokens or environment files here.
