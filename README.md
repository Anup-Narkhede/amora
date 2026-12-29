# Hospital Management System

Next.js app for running a clinic: patients, inpatient care, therapies, billing, stock and staff.
Data is kept in PostgreSQL. Everything, including the database, runs from this folder.

**Contents:** [Run it](#run-it) · [Tech stack](#tech-stack) · [Architecture](#architecture) ·
[How it flows](#how-it-flows) · [Test it](#test-it) · [Where things are](#where-things-are) ·
[Security](#security) · [Go online](DEPLOY.md) · [Future plan](FUTURE_PLAN.md)

## Run it

**Setting it up on another computer?** Follow [HOW_TO_RUN.md](HOW_TO_RUN.md): one script for Windows, Mac or Linux.

Needs Node.js 20 or newer. PostgreSQL is included, so there's nothing else to install.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and sign in with any staff profile. The demo PIN is `1234`; everyone you add
yourself gets a longer one. **To put it online, follow [DEPLOY.md](DEPLOY.md).**

The first run creates `apps/web/.env`, the database and demo data. The database keeps running in the
background after you stop the app.

| Command | What it does |
|---|---|
| `npm run db:start` | Starts the database and applies any new table changes |
| `npm run db:sample` | Adds a separate hospital with made-up invoices and insurance claims, to try the reports and follow-ups |
| `npm run backup create` | Saves an encrypted backup in `apps/web/backups`. Starting the database does this once a day. |
| `npm run backup check <file>` | Restores a backup into a temporary database and compares every record |
| `npm run zip` | Makes `hms-project.zip` to give to someone. Never zip the folder by hand: it holds your data and keys. |
| `npm run db:stop` | Stops the database. Your data is kept. |
| `npm run db:reset` | **Deletes all local data** and starts again with demo data |

To use another PostgreSQL server, change `DATABASE_URL` in `apps/web/.env`, and set `TEST_DATABASE_URL` to a
database on your computer. Tests add and delete records, so they refuse to run anywhere else.

## Tech stack

| Layer | Technology | Version |
|---|---|---|
| **Language** | TypeScript, on Node.js 20 or newer | 5.9 |
| **Framework** | Next.js (App Router): the pages and the API in one app | 16.5 |
| **Screens** | React | 19.3 |
| **Design** | Tailwind CSS, shadcn/ui on Radix, Lucide icons | 4.3 |
| **Data on screen** | TanStack Query: loading, caching and refreshing | 5.109 |
| **Charts** | Recharts | 3.11 |
| **API checks** | Zod, which also produces the API documentation | 4.6 |
| **Database** | PostgreSQL, included for local use | 17 |
| **Database access** | Prisma, with versioned migrations | 6.19 |
| **Sign-in** | Our own: PINs hashed with scrypt, and a signed HttpOnly cookie | – |
| **API documentation** | OpenAPI, shown with Swagger UI | 5.36 |
| **Tests** | Vitest (rules and API), Playwright (browser), axe (accessibility) | 4.1, 1.66, 4.13 |
| **Code quality** | ESLint, TypeScript strict checks | 9.39 |
| **Going online** | Docker | – |

## Architecture

One Next.js app serves the pages and the API. Only the server touches the database.

```mermaid
flowchart TB
  staff(["Hospital staff<br/>computer, tablet or phone"])

  subgraph browser["Browser"]
    pages["Pages<br/>app/"]
    parts["Shared parts<br/>components/"]
    store["Stores and TanStack Query<br/>features/*/store.ts"]
  end

  subgraph server["Next.js server"]
    api["API routes<br/>app/api/"]
    guard["Every request: sign-in, permissions,<br/>input checks, activity log<br/>lib/server/route.ts"]
    service["Database work<br/>features/*/server.ts"]
    docs["API documentation<br/>/api-docs"]
  end

  rules["Rules as plain functions<br/>features/*/logic.ts"]
  db[("PostgreSQL<br/>through Prisma")]
  backup["Encrypted backups<br/>scripts/backup.ts"]

  staff --> pages
  pages --> parts
  pages --> store
  store -- "JSON over HTTPS" --> api
  api --> guard --> service
  service -- "transactions" --> db
  pages -. "check as you type" .-> rules
  service -. "check again before saving" .-> rules
  docs -. "describes" .-> api
  db --> backup
```

The browser and the server use the **same rules**, so a warning in a form and the server's answer always agree.
Every record belongs to one hospital, and every query is limited to the hospital of the person signed in.

## How it flows

### Saving a change

```mermaid
sequenceDiagram
  actor User
  participant Page
  participant API as API route
  participant Rules as logic.ts
  participant DB as PostgreSQL

  User->>Page: Presses Save
  Page->>API: Sends the entries
  API->>API: Signed in? Allowed? Entries valid?
  alt Refused
    API-->>Page: Reason, in plain words
    Page-->>User: Form stays open with the reason
  else Accepted
    API->>DB: Starts a transaction and locks the hospital
    API->>Rules: Checks the rules with current data
    alt A rule is broken, such as a full room
      API->>DB: Undoes everything
      API-->>Page: Reason, or a warning to confirm
    else All fine
      API->>DB: Saves the change and its activity log entry
      API->>DB: Commits both together
      API-->>Page: The saved record
      Page-->>User: Confirmation, and the lists refresh
    end
  end
```

The lock makes changes in one hospital run one at a time, so two people can't take the same bed, invoice
number or therapy.

### A patient's journey

```mermaid
flowchart TD
  register["Register patient<br/>gets a UHID, BP and readings"] --> visit["Appointment<br/>warns about overlaps"]
  visit --> consult["Consultation<br/>and prescription"]
  consult --> stay{"Needs to stay?"}
  stay -- "No" --> bill
  stay -- "Yes" --> admit["Admit<br/>takes a bed"]
  admit --> care["Inpatient care"]
  care --> vitals["Vitals and round notes"]
  care --> therapy["Therapies and Panchakarma"]
  care --> meals["Meals from Menus"]
  therapy --> schedule["Therapy schedule"]
  meals --> kitchen["Kitchen"]
  care --> discharge["Discharge<br/>frees the bed, stops undelivered meals"]
  discharge --> bill["Invoice<br/>therapies, charged meals, GST, discount"]
  bill --> insured{"Is an insurer paying a part?"}
  insured -- "No" --> paid["Paid"]
  insured -- "Yes" --> claim["Insurance claim<br/>starts by itself"]
  claim --> received["Money received"]
  paid --> reports["Reports: growth, services, GST"]
  received --> reports
```

### An insurance claim

```mermaid
stateDiagram-v2
  state "Approval requested" as requested
  state "Approved" as approved
  state "Ready to send" as ready
  state "Sent to insurer" as sent
  state "Insurer needs details" as query
  state "Insurer says paid" as saysPaid
  state "Settled" as settled
  state "Rejected" as rejected

  [*] --> requested: before treatment
  requested --> approved
  approved --> ready: bill made
  [*] --> ready: bill made without approval
  ready --> sent
  sent --> query
  query --> sent
  sent --> saysPaid
  saysPaid --> settled: money in the bank, with a UTR
  sent --> settled: money in the bank, with a UTR
  sent --> settled: part paid, the rest given up with a reason
  sent --> rejected: insurer refuses
  settled --> [*]
  rejected --> [*]
```

This is the usual path. Staff can also move a claim straight to another open stage. Until it's settled or
rejected, it keeps a reminder date.

## Test it

Install the test browser once:

```bash
npx playwright install chromium
```

| Command | What it checks |
|---|---|
| `npm run test:unit` | Each rule: given input, expected output |
| `npm run test:api` | The API and database: saving, permissions, people acting at the same moment, attacks, and backups |
| `npm run test:e2e` | Full journeys in a real browser, on desktop, tablet and phone, plus accessibility |
| `npm test` | All three |
| `npm run typecheck` | Types |
| `npm run lint` | Common mistakes in the code |
| `npm run build` | Production build |

Tests use a separate database, `hms_test`, and never touch your data.

## Where things are

```text
apps/web/
  app/              Pages, and the API under app/api
  components/app/   Shared parts: page layout, tables, forms, pop-ups, menu
  components/print/ Printed documents, with the hospital's letterhead
  components/ui/    shadcn/ui components, ours to change
  features/<name>/  components/  Parts used only by this feature
                    logic.ts   Rules as plain functions
                    server.ts  Reads and writes the database, using those rules
                    store.ts   How pages call the API
  lib/              Dates, money, IDs and errors
  lib/server/       Database, sign-in, permissions and request handling
  prisma/           Tables and migrations
E2E/                unit/  api/  flows/  fixtures/
scripts/db.mjs      Runs the local database
DEPLOY.md           Steps for going online
```

A change travels: **page → store → API route → server → database**.

## API documentation (Swagger)

With the app running, open http://localhost:3000/api-docs. You can try each route there, as whoever is
signed in to the app in the same browser. **It changes real data.** The OpenAPI file, for tools such as
Postman, is at `/api/openapi`. Once online, only doctors and administrators can open either.

It's generated from the rules the API checks. After adding a route, describe it in
`lib/server/openapi/endpoints.ts` and its reply in `replies.ts`, or the API tests fail.

## Treatments are the one price list

Appointments, inpatient therapies, Panchakarma courses and invoices all use **Treatments**. A therapy given to a
patient keeps the price and GST it had that day. "Something else" covers what isn't on the list.

## Readings: BP and the rest

BP, pulse, temperature, weight, SpO₂ and breathing can be taken while registering or admitting a patient, from
**Record readings** on their record, or on the ward. A consultation on the same day starts with them filled in.
A blank reading is never guessed, and readings from an earlier day are never reused.

## How appointments work

- **Any time:** a start time and minutes. The minutes come from the treatment and can be changed. A booking
  must end before midnight.
- **Where:** a therapy room, the patient's own room (only while admitted), or no room. Therapy rooms are under
  **Rooms** and are separate from the rooms patients stay in, so they never affect beds.
- **Tags:** under **Treatments**, set where each one can be given. "Not set" allows any place.
- **Overlaps:** booking the same therapy room, person or patient twice at once gives a warning, with "Book
  anyway". A therapy room can take several patients at once if you say so. Therapy in patients' own rooms
  never warns about the room. The server checks too, and records who accepted an overlap.
- **Needs attention:** a booking to come is flagged in red when the patient has been discharged, the treatment's
  tag changed, or an old time couldn't be read.

The rule is `findClashes` in `features/appointments/logic.ts`, used by both the form and the server.

## How menus and meals work

- **Menus** has the dishes and meal times, both editable. Switch a dish off to pause it.
- **Assign** sends a dish to the kitchen for one or more admitted patients: all of them or none. It asks before
  giving someone a second order for the same meal and day. The inpatient **Meals** tab uses the same menu.
- An order keeps the dish's name, tags and allergens as they were. Allergens are shown, not checked: patients
  have no allergy record yet.
- A discharge marks undelivered meals from that day on as stopped. They stay visible, but off the printed list
  and the bill.
- **Charge:** each dish is included in the stay, or charged separately at its own price and GST. An order keeps
  the price it had. Charged meals are ticked on the bill already, and each can be billed once. Mark meals as
  delivered before a discharge: undelivered ones are stopped and not billed.

## How diet plans work

- **Menus → Diet plans** has plans for several days, made from your dishes. Doctors add and change them.
- A doctor prescribes one from the patient's record, and can change it for that patient only.
- **Admitted:** every meal is ordered at once for its own day, so nothing has to run overnight. **At home:** it's
  only printed.
- Two plans can't cover the same day. Stopping one takes its undelivered meals off the kitchen's list from today.
- After a discharge the plan carries on at home, without the kitchen. Printing gives the days that are left.

## How insurance claims work

A claim is open until its money is recorded with a bank reference (UTR), or it's closed or rejected
with a reason. "Insurer says paid" is still open: it's their word, not money received.

**Approval requested → Approved → Ready to send → Sent → (Needs details / Says paid) → Settled**

- Income counts an insurer's share on the day it arrives, never when the bill is made.
- An open claim has a reminder date. Due ones show on the dashboard and under Insurance claims.
- The app writes the reminder email. You send it from your own email app, then record it.

## Security

- **Sign-in:** five wrong PINs lock that person for 15 minutes. New PINs have 6 to 10 digits, and people
  change a PIN that someone else chose. 20 minutes without use signs them out.
- **On a live system** easy PINs are refused, even if they're right. So the demo PIN never opens one.
- **New devices** need the hospital's code once. It's under Settings. While developing, all hospitals are listed.
- **Permissions** are checked on the server for every request. Anything not granted is refused.
- **Activity log:** who opened a patient's record, and every change, sign-in and refusal. The database
  itself refuses to edit or delete entries. Doctors and administrators can read it.
- **Backups** are encrypted with `BACKUP_KEY` in `apps/web/.env`. Without that key they can't be opened.

## GST

Each treatment has a GST rate and SAC code, "Exempt" to begin with. A discount comes off before GST. Reports
count income without GST, because that money is owed to the government. **Reports → GST** has the month's
totals and a file for the accountant. Ask the accountant which services are exempt.

## Licenses (only if you sell this app)

Off unless `LICENSE_PUBLIC_KEY` is set. Then each hospital gets a 30-day trial, and afterwards needs a key
or becomes read-only. `scripts/license.ts` makes the keys; only the holder of the private key can.

## Changing the look

All colours and the corner radius are at the top of `app/globals.css`, for light and dark. Change
`--primary` to rebrand the app. Build screens from these, so they stay consistent:

| Need | Use |
|---|---|
| Page and title | `Page`, `PageHeader`, `Section`, `StatCard` |
| List | `DataTable`. It turns into cards on phones. |
| Form in a pop-up | `FormDialog` with `TextField`, `SelectField`, `TextAreaField`, `CheckboxField` |
| "Are you sure?" | `ConfirmDialog` |
| Save, refresh and show a message | `useAction` |
| Print | `usePrint` with `PrintDocument` |

To add another shadcn/ui component, run `npx shadcn@latest add <name>` in `apps/web`.

## Adding a feature

1. Add the table to `prisma/schema.prisma`, then run `npx prisma migrate dev --name what-changed` in `apps/web`.
2. Put the rules in `logic.ts`. Throw `AppError` for problems the user should see.
3. Add `server.ts` and a route built with `readRoute` or `writeRoute`. They handle sign-in,
   permissions, input checks and saving all-or-nothing. Always filter by `hospitalId`.
4. Add `store.ts`, and use `useSession` and `useCollection` in the page.
5. Add a unit test for the rules, an API test, and a flow for the journey.
