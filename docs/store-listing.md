# Store listing copy — ALAB GradeSim

Assets for Chrome Web Store, Firefox AMO, and Edge Add-ons submissions.
Manifest already has: name "ALAB GradeSim", 128px icon, MV3, BulSU privacy policy URL.

## Name
ALAB GradeSim

## Short description (CWS: 132 chars max, AMO: ~250)
BulSU GWA calculator, Latin honors simulator, and course planner. Reads your grades straight from ALAB SMS — everything stays on your device.

## Category
Education (CWS) / Education (AMO) / Productivity (Edge)

## Full description

ALAB GradeSim is a GWA calculator and course planner built for BulSU students.

**Grades**
- Pulls your grades from ALAB SMS automatically (uses your own logged-in session — it never sees your password)
- GWA by semester or by year, with NSTP/HK/PE excluded correctly
- Marks scholar sems and shows your trajectory toward Latin honors

**Planner**
- Lays out your remaining courses sem by sem around prerequisites and ALAB SMS offering history
- Uses your real curriculum from ALAB SMS, so every program gets an accurate plan
- What-if mode: see how a failed or planned course moves your graduation
- Unit cap control: plan around your scholarship or work schedule

**Privacy**
- No accounts, no analytics, no ads, no tracking
- Grades never leave your device — stored in browser extension storage only
- Optional hand-off to the gradesim.bulsu.tools web app happens entirely inside your browser

Built by students, for students. Not affiliated with BulSU or ALAB SMS.

## Permissions justification (CWS asks for this)
- `storage` — keeps grades and preferences locally
- `activeTab`/`scripting` on alabsms.bulsu.edu.ph — reads the grades page you already have open
- Host permission limited to alabsms.bulsu.edu.ph and gradesim.bulsu.tools only

## Screenshots needed
- Popup: GWA display with real-looking data (fixture injection or staged)
- Popup: planner remaining-courses view
- Optional: settings/help view
- Size: 1280×800 or 640×400 for CWS; AMO accepts same

## Single purpose statement (CWS requires)
Calculates GWA and plans remaining coursework for BulSU students using grades read from ALAB SMS.

## Privacy policy URL
https://gradesim.bulsu.tools/privacy/

## Support URL
https://github.com/bulsutools/alab-gradesim/issues

## Store-specific notes
- **CWS**: $5 developer signup. First upload must be manual via dev console, then API secrets work. Needs 128×128 promo tile (icon128.png works). Review can take days.
- **AMO**: free. First version must be uploaded via web UI (adds "unlisted" then publish). API JWT keys from developer hub. `web-ext sign --channel listed` handles it.
- **Edge**: free Partner Center account. API v1.1 with product ID + API key. Uses the Chrome build.
