# NovaStack | Implementation plan
14 December 2026 · Target recording 15 December · Defense 16 December

## Release criterion

Starting with an empty study, a commission must be able to issue v2 and reconstruct its supporting passage, original Harvey response, v1 objection, reviewer and authorization. Every handoff must be visible in the recording. Use public legal sources and synthetic identities until account and institutional permissions are confirmed.

Source of scope: SRSNovaStack.pdf, physical pp. 10–16 (RF-01 to RF-09 and case), 21–24 (quality and actors), 36–44 (PT and PE-01). Defensa y Diseño final.pdf, p. 1 requires the chosen tools, storage, value flow and usability in a maximum of 15 minutes. The following implementation decisions are proposals for this pilot.

## Working tree and boundaries

Run npm test from novastack with Node 24 or newer. No dependencies are needed for the first milestone.

| Path | Responsibility | State |
|---|---|---|
| src/workflow.ts | Pure transition rules and evidence checks | Implemented and unit tested |
| migrations/0001_core.sql | Initial relational schema, foreign keys and uniqueness | Executed on local SQLite only |
| tests/core.test.ts | Rules and migration smoke tests | 8 passed locally |
| src/worker.ts, src/auth.ts | HTTP routing and verified identity | Planned |
| src/repository.ts | Bound D1 queries, scoped reads and conditional writes | Planned |
| src/harvey.ts, src/trello.ts | Prompt and import validation, remote task adapter | Planned |
| web/ | Vite, TypeScript, Spanish UI and print stylesheet | Planned |
| tests/integration/ | D1, API and browser tests with recorded evidence | Planned |

One Worker serves the Vite build and /api/v1 on the same origin. Use Cloudflare Access for the deployed portal. Verify the Access assertion using configured issuer and audience before resolving subject and membership. Derive permission from the selected study’s college and server-side roles. Reject unknown identities and out-of-scope studies. Restrict mutations to same-origin JSON requests. Isolate local demo identities in a separate development entry point. Never deploy a role picker.

## Build sequence

Estimates are focused engineering time, excluding account provisioning. Run the provider checks in parallel with local work. Stop adding features once the recording criterion is met.

| Milestone | Estimate | Deliverable and exit test |
|---|---:|---|
| M0 · Domain | Complete locally | Run npm test. A returned version cannot be authorized, and a duplicate assignment fails. |
| M1 · Runtime | 1–2 h | Pin Vite and Wrangler in package-lock, configure static assets and DB binding, apply 0001 locally, seed two colleges and four role memberships. Verify GET /me, POST /studies, refresh and access denial across colleges. |
| M2 · Research | 2 h | Build study and evidence views. Admit two sources, exclude a reserved one, copy a prompt, use Harvey and paste the response. Save H-01 pending with its locator. Reload and recover the exact original response. |
| M3 · Assignment | 2–3 h | Implement the adapter and review screen. Reserve OBS-01, create the card once, move it in Trello, refresh by ID. Test double submission and interrupted confirmation. |
| M4 · Decision | 2–3 h | Record a reason, create v2, assign OBS-02, check citations, accept and separately authorize v2. Print the exact approved snapshot and compare with v1. |
| M5 · Recording | 1–2 h | Run PE-01 on actual accounts, record two roles in separate profiles, capture evidence and update the architecture slide from the running environment. |

**First provider checks.** Verify Harvey can accept the two public documents and return inspectable references. Check whether a workspace administrator has enabled API use. For Trello, confirm the real board, list IDs, member mapping and permission to create and read a disposable test card. Verify Cloudflare deployment access and D1 availability. Do not put credentials into the repository, browser bundle, logs or video.

## Data and consistency

The schema uses a globally unique study ID and composite keys inside each study. A finding is the pilot’s unit of conclusion. Its logical ID stays stable across version numbers. Use UUIDs internally and show short labels such as EST-01, H-01 and OBS-01. The first release allows one reviewer assignment per version. Add a separate display code mapping in M1 and a Trello member mapping before M3.

- College → member roles and studies. Study → sources and consultations. Inputs identify the sources selected for each prompt. Validate admission and college on the server. Freeze source editions and consultations once referenced.
- Study → versions → findings → citations. Store original text, passage, locator, support direction and check metadata. Require at least one checked supporting passage per conclusion and review of all attached passages. Contradictory evidence alone cannot verify a conclusion. Add a resolution field for contrary evidence and alternative rationale before M4.
- Version → assignment → external card ID. Keep list status separate from the internal decision. Events record actor, server time, action and reason. Store UTC and display Caracas time.
- Freeze text on submission. Allow only the assigned reviewer to record checks during review. On return create a new draft with the next number, copy the evidence references and clear all checks. Preserve earlier decisions and the prior version. Never reuse a card to approve a different version.
- For every mutation derive current version, role, assignment and evidence totals from D1. Do not trust these fields in JSON. Guard updates by study, version and expected state. Persist the business change and its event atomically using a D1 batch with a guarded event insert or a trigger. Require exactly one affected record. Test two simultaneous decisions and prove that only one event survives.

| Current state | Command | Actor | Result |
|---|---|---|---|
| draft | submit with at least one finding and a valid assignment | Coordinator | review |
| review | return with a reason | Assigned reviewer | returned |
| returned | create successor | Author | New draft, previous version unchanged |
| review | accept after evidence checks | Assigned reviewer | accepted |
| accepted | authorize current supported version | Designated approver | authorized |
| authorized | print | Permitted member | Read-only HTML with print CSS |

## HTTP contract

Prefix /api/v1. All paths below use opaque IDs. S means /studies/{studyId} and V means S/versions/{n}. Use 201 for creation, 200 for reads, 202 for unresolved remote confirmation, 401 for missing identity, 403 for denied actions, 404 for an inaccessible study, 409 for stale state and 422 for invalid inputs. Return errors as {code, message, requestId} with Spanish messages.

| Method and path | Request → result |
|---|---|
| GET /me | Identity → college memberships and allowed actions |
| POST /studies, GET S | College, question, cutoff → study, current version and timeline |
| POST S/sources | Title, URL, edition, disposition, reason → source ID |
| POST S/consultations | Source IDs, prompt, original response, mode → consultation ID |
| POST S/versions | Previous number if applicable, method, limitations → draft number |
| POST V/findings | Consultation ID, claim and citations with source ID, locator, passage and support direction → pending finding |
| POST V/assignments | Reviewer, due time, client request ID → assignment and remote status |
| POST V/assignments/refresh | Stored card ID → list and last successful read time |
| POST V/checks | Finding, source, locator and check result → recomputed coverage |
| POST V/decisions | Action and reason if returning → state and event ID |
| GET V/report | Authorized snapshot → printable HTML with study, question, method, limitations, citations, decisions and responsible person |

## Integration contracts

**Harvey.** Implement preparePrompt and importResponse first. Show the selected sources, copy the question, open Harvey separately and paste the response back as plain text. The investigator manually selects matching documents in Harvey. Record the actual modality and original response before editing. No browser automation or Harvey secret in the portal. If a supported API is later proven, implement it behind the same input and output contract.

**Trello.** Configure TRELLO_KEY and TRELLO_TOKEN as server secrets. Configure board, list IDs, public portal origin and reviewer mapping separately. Reserve a pending assignment in the submission batch. Only the request that atomically claims pending → sending may call POST /1/cards. Send assignment code, version, instruction, protected link, list, member and due date. Persist the returned ID and short URL. On refresh call GET /1/cards/{id}, validate the board and map the list. Treat a timeout or abandoned sending state as uncertain. Reconcile by unique assignment code before retrying. Require human resolution for zero or multiple matches. Test with an injected timeout after a successful remote create. Never auto-authorize based on a list move.

**Deployment.** Use local D1 for development and a separate demonstration database. Keep local secrets in ignored .dev.vars. Validate the migration on a fresh database, then deploy to an Access-protected preview only after provisioning. Check no alternate public route bypasses the intended access controls. If hosting is unavailable, show localhost and local identities in the diagram. If Trello is manual, record the URL, actor and timestamp and remove the API arrow. Record only proven paths.

## PE-01 recording checklist

1. Capture EST-01 and two admitted documents. Record Harvey’s genuine answer and cite the original location.
2. Capture H-01 as pending. Verify an early report request is refused.
3. Show OBS-01 in the real board, assigned and dated. Move it and refresh the portal. Record an objection to v1.
4. Show v2 alongside unchanged v1, a new OBS-02 and cleared verification. Check the original passage, accept v2 and authorize in a separate role.
5. Open the saved PDF outside the browser tab. Trace its claim to the source, decision and original objection. Show verified findings / total, with no percentage for zero findings. Measure opening to first submission and submission to decision per version. Label elapsed time separately from labor.
6. Record build identifier, provider modes, browser, timestamps, expected and observed results. Keep failures in the test log. Save a local video and stills.

**Deferred scope.** Full contribution intake RF-08, a complete RF-07 comparison matrix, archival PDF/A, webhooks and automatic Harvey access. Local tests do not establish live connectivity, accessibility compliance or institutional readiness.
