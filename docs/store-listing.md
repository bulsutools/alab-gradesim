# Store listing copy: ALAB GradeSim

Assets for Chrome Web Store, Firefox AMO, and Edge Add-ons submissions.
The manifests carry the name "ALAB GradeSim", the 128px icon, and MV3. The
privacy policy URL is a store submission field, listed below, not a manifest key.

## Name

ALAB GradeSim

## Short description

CWS allows 132 characters; AMO allows about 250 characters. Both use the same
line below (under 132 characters).

BulSU GWA calculator, honors simulator and course planner. Reads grades from ALAB SMS; data stays on your device.

## Category

Education (CWS) / Education (AMO) / Productivity (Edge)

## Full description

ALAB GradeSim is a GWA calculator and course planner built for BulSU students.

**Grades**
- Pulls your grades from ALAB SMS automatically using your own logged-in session. It never sees your password.
- GWA by semester or by year, with NSTP/HK/PE excluded correctly.
- Marks scholar sems and shows your trajectory toward Latin honors.

**Planner**
- Lays out your remaining courses sem by sem around prerequisites and ALAB SMS offering history.
- Uses your real curriculum from ALAB SMS, so every program gets an accurate plan.
- What-if mode shows how a failed or planned course moves your graduation.
- Unit cap control lets you plan around your scholarship or work schedule.

**Privacy**
- No accounts, no analytics, no ads, no tracking.
- Grades stay in your browser: stored in browser extension storage, or written to a JSON file only when you choose Save backup.
- Optional hand-off to the gradesim.bulsu.tools web app happens entirely inside your browser.

Built by students, for students. Not affiliated with BulSU or ALAB SMS.

## Permissions justification

CWS asks for this. The manifests request only:

- `storage` keeps grades and preferences locally.
- Host permission for `https://alabsms.bulsu.edu.ph/*` and `https://alabsms-server.bulsu.edu.ph/*` reads the logged-in ALAB SMS grades and enrollment API.
- Access to `https://gradesim.bulsu.tools/*` comes from `externally_connectable` in Chrome and Opera, and from a content script in Firefox. No `activeTab` or `scripting` permission is requested.

## Screenshots needed

- Popup: GWA display with real-looking data (fixture injection or staged)
- Popup: planner remaining-courses view
- Optional: settings/help view
- Size: 1280x800 or 640x400 for CWS; AMO accepts the same

## Single purpose statement

CWS requires this.

Calculates GWA and plans remaining coursework for BulSU students using grades read from ALAB SMS.

## Privacy policy URL

Submission field for CWS, AMO and Edge:

https://gradesim.bulsu.tools/privacy/

## Support URL

https://github.com/bulsutools/alab-gradesim/issues

## Store-specific notes

- **CWS**: $5 developer signup. First upload must be manual via dev console, then API secrets work. Needs a 128x128 promo tile (icon128.png works). Review can take days.
- **AMO**: free. First version must be uploaded via web UI (adds "unlisted" then publish). API JWT keys from developer hub. `web-ext sign --channel listed` handles it.
- **Edge**: free Partner Center account. API v1.1 with product ID and API key. Uses the Chrome build.
