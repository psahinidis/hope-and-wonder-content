# Hope & Wonder: monthly collections

A few well-sourced stories of discovery and wonder for each finished month, collected automatically
from open feeds and published as plain JSON in `hope/YYYY-MM.json`.

- **Where:** `https://raw.githubusercontent.com/<owner>/<repo>/main/hope/YYYY-MM.json`
- **When:** a scheduled job runs on the 1st and 15th of each month (see `.github/workflows/hope-wonder.yml`).
- **What each story carries:** the source's own headline and opening sentences, its name, date, link, licence and credit. The words are the sources', not ours, and findings can change.
- **Sources:** an allowlist of space-science and wildlife outlets whose reuse terms permit this (ESA/Webb, ESA/Hubble, NOIRLab, ESO, NASA, and Mongabay only where an article states a Creative Commons licence). See `scripts/sources.mjs`.
- **The month's picture:** each finished month can carry one picture: ESA/Webb's Picture of the Month, or else the lead image of a release already chosen for that month from ESA/Webb, ESA/Hubble, NOIRLab or ESO, whose images are CC BY 4.0. Each keeps its full credit line from the source's own image page, and is skipped if that line claims copyright. NASA images are not used. See `scripts/pictures.mjs`.
- **Standard:** no distressing news, conflict or partisan politics; preliminary findings are marked as such. A published month is never reselected; a page that disappears is withdrawn automatically.
- **Corrections:** edit the month's file, set a story's `status` to `withdrawn` or fix its text, add a `revisions` entry and raise `version`.
- **Inactivity risk:** GitHub pauses scheduled workflows in a public repository after 60 days without repository activity, and a paused workflow cannot re-enable itself. Each run commits `heartbeat.txt` to avoid that, but whether such a commit counts as activity is not confirmed. If the job stops, open the Actions tab and enable it by hand (or push any commit). The app keeps working either way: it holds every month it has already fetched and ships with the published collections.
- **No credentials, no personal data and no application code are in this repository.**

Run locally: `node scripts/build.mjs --dry`.
