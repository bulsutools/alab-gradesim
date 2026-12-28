# Triage: alab-grade-tools

Date: 2026-11-27 · Branch: `main` · Verdict: **archive**

## What this repo is

MV3 browser extension (Vite build) that scrapes grade **tables** from the
ALAB SMS DOM (`src/content.js` + `src/parser.js`) and overlays a panel with
weighted GWA, per-term breakdown, subject search, failed-row count, target-GWA
"required average" calculator, and CSV/JSON download buttons.

## Check result

`npm install` (up to date) + `npm run check`: **pass** — 13/13 vitest tests,
vite build clean (`dist/content.js` 12.21 kB). Note: `src/domain.js` contains a
literal `[SECRET]` placeholder inside `isExcludedSubject`, so subject exclusion
always returns `false` — the NSTP/PE exclusion feature is **non-functional in
the shipped code** (dead since initial commit, likely a scrubbed token).

## Git / publish status

- Remote: `git@github.com:bulsutools/alab-grade-tools.git`, clean tree, 5
  commits all dated 2026-11-21 (initial import + CI/packaging/XPI), nothing
  since.
- No deploy evidence; packaged only as a dist/XPI artifact. Superseded by
  `alab-gradesim` (active, remote `bulsutools/alab-gradesim`, forked from
  `uplbtools/gradesim`, commits through 2026-11-22).

## Feature-gap vs alab-gradesim

| Feature (this repo) | gradesim coverage | Verdict |
| --- | --- | --- |
| DOM table scraping of ALAB grades | Reads ALAB SMS **JSON API** directly (`alab-content.js`) | gradesim strictly better |
| Weighted GWA per term + overall | GWA + honors GWA in popup (`popup.html`, `requirements.js`) | covered |
| Subject/term search + highlight | Full grade list + filters in popup | covered |
| Failed-row detection (`isFailedRow`, grade 5 / remark) | `gradeResult` → 'failed' states; failed-course cost in planner | covered, deeper |
| Exclusion lists (NSTP/PE checkboxes) | `NON_GWA_PREFIXES` auto-excludes NSTP/HK/PE; per-course "leave out of GWA" UI | covered — and actually works here it doesn't |
| Target GWA / required-average calculator | `gwaOutlook()` + custom target GWA input in popup | covered |
| CSV download of grade table | **No CSV** — only JSON backup (grades + settings) via `popup.js:1509` | **gap** |
| JSON export of scraped terms | Backup JSON exists but is a different shape/settings bundle | partially covered |

## Recommendation

**Archive this repo.** Every user-facing feature exists in alab-gradesim in a
stronger form; the DOM-scraping approach is fragile by comparison and the
exclusion code is broken anyway. Do not merge anything wholesale.

One small, self-contained idea worth noting (do **not** port blindly — gradesim
already has a backup JSON path): if gradesim users ever ask for spreadsheet
export, `toCsv()` / `csvCell()` in `src/domain.js` (lines ~97–109) is a clean,
dependency-free CSV serializer for term→rows data that could be adapted to the
API-shaped grade objects. Everything else here is superseded.
