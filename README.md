# Hope & Wonder: monthly collections

A few well-sourced stories of discovery and wonder for each finished month, collected automatically
from open feeds and published as plain JSON in `hope/YYYY-MM.json`.

- **Where:** `https://raw.githubusercontent.com/<owner>/<repo>/main/hope/YYYY-MM.json`
- **When:** a scheduled job runs on the 1st and 15th of each month (see `.github/workflows/hope-wonder.yml`).
- **What each story carries:** the source's own headline and opening sentences, its name, date, link, licence and credit. The words are the sources', not ours, and findings can change.
- **Sources:** an allowlist of space-science and wildlife outlets whose reuse terms permit this (ESA/Webb, ESA/Hubble, NOIRLab, ESO, NASA, and Mongabay only where an article states a Creative Commons licence; for the almanac, Wikimedia Commons, Wikipedia and Our World in Data). See `scripts/sources.mjs`.
- **The month's almanac:** each finished month can carry one picture and one piece of progress. The picture is a Wikimedia Commons Picture of the Day from that month showing an animal, plant or wild place (open licence and author required, read with its structured data), with the opening of its Wikipedia article (CC BY-SA 4.0); when none qualifies, ESA/Webb's Picture of the Month or a CC BY 4.0 release image (ESA/Webb, ESA/Hubble, NOIRLab, ESO). The progress is an Our World in Data insight (CC BY) about something getting better for everyone, never one group against another; when none was published that month, an earlier one not yet shown. See `scripts/almanac.mjs`, `scripts/livingWorld.mjs` and `scripts/progress.mjs`.
- **Standard:** no distressing news, conflict or partisan politics; preliminary findings are marked as such. A published month is never reselected; a page that disappears is withdrawn automatically.
- **Corrections:** edit the month's file, set a story's `status` to `withdrawn` or fix its text, add a `revisions` entry and raise `version`.
- **Inactivity risk:** GitHub pauses scheduled workflows in a public repository after 60 days without repository activity, and a paused workflow cannot re-enable itself. Each run commits `heartbeat.txt` to avoid that, but whether such a commit counts as activity is not confirmed. If the job stops, open the Actions tab and enable it by hand (or push any commit). The app keeps working either way: it holds every month it has already fetched and ships with the published collections.
- **No credentials, no personal data and no application code are in this repository.**

Run locally: `node scripts/build.mjs --dry`.
