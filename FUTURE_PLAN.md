# Future plan

Ideas agreed but **not built yet**. Move an item out of this file once it's done.

| # | Feature | Status |
|---|---|---|
| 1 | [Suggest diagnostic tests in a prescription](#1-suggest-diagnostic-tests) | Planned |
| 2 | [Keep results of tests a patient already had](#2-keep-test-results-on-the-patients-record) | Planned |
| 3 | [Patient allergies](#3-patient-allergies) | Suggested, not confirmed |
| 4 | [Automatic emails to insurers](#4-automatic-emails-to-insurers) | Set aside for later |

## 1. Suggest diagnostic tests

**Need:** while writing a prescription, the doctor suggests tests, such as CBC, blood sugar or an X-ray.

**How it would work**
1. A **Suggested tests** part, below the medicines, in both places a doctor prescribes: **New prescription** and
   **New consultation**.
2. Each line has the test, an optional note such as "Fasting", and an urgent mark.
3. Tests are chosen from a list the hospital edits itself. "Something else" allows typing one.
4. They print on the prescription under their own heading, so the patient can take it to a lab.
5. If the patient had the same test recently, the form shows its date and result, so it isn't repeated without need.

**Done when**
- [ ] Tests can be added, changed and removed before saving, and a prescription without tests still works.
- [ ] They show on the saved prescription and on the printout.
- [ ] Changing or deleting a test in the list never alters past prescriptions.
- [ ] Only doctors can suggest tests, as with medicines.

## 2. Keep test results on the patient's record

**Need:** if the patient has already been tested, here or elsewhere, add those details to their record.

**How it would work**
1. A **Test results** section on the patient's record, below Readings.
2. **Add result:** test, date, lab, result with its unit, normal range, and a note. An unknown date can be left out
   and shows as "Date not known". It's never guessed.
3. A test suggested in feature 1 shows as **Waiting for result** until its result is added.
4. The latest results show while the doctor writes a consultation or prescription.
5. Later, as a second step: attach the report as a photo or PDF.

**Done when**
- [ ] A result can be added for any patient, with or without a suggestion before it.
- [ ] Adding a result for a suggested test closes that suggestion.
- [ ] Results are listed newest first, and every view and change is in the activity log.
- [ ] A wrong result can be corrected, and the activity log keeps what was changed.
- [ ] Another hospital's results are never visible.

### What it needs in the code

| Part | Change |
|---|---|
| Tables | `DiagnosticTest` (the hospital's list), `SuggestedTest` (linked to a prescription or a consultation), `TestResult` |
| New feature folder | `features/tests/`, with `logic.ts`, `server.ts`, `store.ts` and `components/` like the others |
| Existing screens | Prescription and consultation forms and printouts, and the patient's record |
| Also update | API documentation, the backup table list, demo data, README and tests |
| Attached reports | Requests are limited to 1 MB today, and backups hold only the database. Files need their own private storage, a size and type check, and a place in the backup. |

### Suggested order
1. The hospital's test list, and suggestions with printing
2. Results on the patient's record, linked to suggestions
3. Recent results shown while prescribing
4. Attached reports

### To decide before building
- [ ] Does your hospital do any tests itself? If so, should they be charged on the bill?
- [ ] Who may add results: only doctors, or nurses and reception too?
- [ ] Which tests should be on the list to begin with?
- [ ] Are photos or PDFs of reports needed from the start, or is typing the result enough?
- [ ] Should results outside the normal range be highlighted? The range must come from the lab's own report.

## 3. Patient allergies

Menus show what a dish contains, but patients have no allergy record, so staff must check by memory. The plan:
record allergies on the patient, show them at the top of the record, and warn before assigning a dish or
prescribing a medicine that matches. "Not asked yet" must look different from "No known allergies".

## 4. Automatic emails to insurers

Today the app writes each reminder and staff send it. Later it could send them every few days until the claim is
settled. It needs the hospital's email account connected and the app running online. See
[DEPLOY.md](DEPLOY.md) for going online.
