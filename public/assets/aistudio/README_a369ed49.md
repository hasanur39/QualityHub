# QualityHub — source files (version 0.0.6)

A Bangla/English app for a factory Quality team: leave tracking, night-duty serial, notice board,
line/post layout, floors, sections and role-based control. Built by Hasanur Rahman.

## The files
| File | What it is |
|---|---|
| `index.html` | The page: header, cards, tabs, and the **data** (inside `<script id="data">`). Contains only SAMPLE data. |
| `styles.css` | All colours, the 6 themes, layout. |
| `app.js` | All the logic: tabs, roles, leave, night duty, lines, themes, login, publishing, auto-update. |
| `data.json` | The sample data in readable form (names are fake: Quality 01, Controller One...). |
| `build.py` | Joins the three files above into ONE file: `dist/QualityHub.html`. |
| `dist/QualityHub.html` | The single-file app (this is what gets published; the tests run on it). |
| `tests/` | Automatic checks (see bottom). |

## Why one big file?
The live app runs as a single page on the Claude artifact host. That host needs ONE file, and the
data is saved inside that same file each time a controller taps "Save & publish".
These split files are the same app, cut into readable pieces. Rebuilding gives back the exact live file.

## Use it
- **Look at it:** open `index.html` in a browser. Viewing works. Login/publish need the Claude host.
- **Rebuild the single file:** `python3 build.py`
- **Check everything:** `python3 build.py && sh tests/run.sh` (needs Node.js)

## Roles (top to bottom)
1. **Master (creator)**: everything; sets PINs, removes accounts, deletes sections, company logo.
2. **Quality Manager**: all floors; manages floor managers and controllers; creates sections.
3. **Floor manager**: his own floor only.
4. **Controller**: his own team only (leave, posts, night duty, notices).
5. Everyone else: view only.

## How updates reach people
`app.js` has `const APPV='0.0.6'` near the top. Every release raises it (0.0.7, 0.0.8 ... 0.0.10,
then 0.1.0, 0.1.1 ...). Open apps check for a newer version when opened, when back online and every
3 minutes; they reload by themselves unless the person has unsaved work. The footer has a
"Check for updates" button that shows whether the check works on that phone.

## Not built yet
- Push notifications (notice / night-duty reminders)
- A4 printable leave reports
- Evaluations (work, attendance, behaviour). Do not add them until real logins exist.
- A real database with real accounts

## Know these limits
- PINs are a **soft lock**. The data sits inside the page, so anyone with the link can read it.
  Real privacy (each person sees only their own floor) needs the planned proper app with real logins.
- Controllers and managers need their own Claude account with **Editor** access to publish.
- Staff names, card numbers and phones are in the live data. Keep real exports private.

## Planned next step
Move to a normal web app with a free database (Supabase) and real logins, installable on phones
(then wrapped as an APK if wanted), with push notifications and A4 reports.
