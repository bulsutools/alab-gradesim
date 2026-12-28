# ALAB Grade Tools (archived)

Vendored copy of `bulsutools/alab-grade-tools` at commit `fbff787`
(2026-12-23), kept for history after the standalone repo is archived.

This was the first ALAB SMS companion extension: a Vite-built MV3 content
script that scraped grade tables on `alabsms.bulsu.edu.ph/grades` and
overlaid weighted GWA, a per-term breakdown, subject search, a target-GWA
calculator, CSV/JSON export, and a Room TBA schedule payload.

It is superseded by [`extension/`](../extension/), which reads the ALAB SMS
JSON API directly instead of scraping the DOM and covers the same features
in the popup, plus the course planner. See `TRIAGE.md` in this directory for
the feature-by-feature comparison written before the archive decision.

Not built or shipped by `extension/build.sh`. The `.github/workflows/ci.yml`
here is inert inside this repository; it only ran in the standalone repo.

One deliberate difference from the upstream source: `src/bridge-config.js`
has `BRIDGE_SECRET` replaced with the `'[SECRET]'` placeholder, matching
`extension/src/schedule.js`. The real value remains in the archived
`bulsutools/alab-grade-tools` repo and in Room TBA's `ALAB_BRIDGE_SECRET`
env var.
