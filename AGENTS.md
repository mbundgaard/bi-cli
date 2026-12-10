# Agent guide

BiCli is a TypeScript/Node 22+ Oracle Simphony Business Intelligence CLI. Read
CONTRIBUTING.md and docs/DEVELOPMENT.md before changing implementation.

- Implemented: authentication, 16 pos-dimensions calls and seven pos-transactions
  calls, plus all twenty aggregations (twelve daily including control, eight quarter-hour).
  Cash-management details, three fiscal reads, KDS details, labor time cards and two payment dimensions are implemented. Five payment-transaction reads complete
  all 56 documented data endpoints across nine areas; implementation is not full live coverage.
  Daily totals have offline and scoped live functionality coverage, not numerical
  reconciliation; empty job-code data leaves populated payroll behavior unverified. Transactions have offline and
  scoped live coverage; empty line-item extensibility data leaves its populated
  behavior unverified. Do not claim planned operations are implemented.
- Payment transactions uses five distinct date bases: settlements stlmtDt, transactions
  busDt, payouts bookingDt, payout-summary payoutDt, chargebacks recordDt. Four routes
  require locRef; summary instead requires acctCode.
  Only transactions/summary have changedSinceUTC. No date aliases, scope discovery,
  native RVC or financial mutations/reconciliation. All five are live-unverified; get
  exact date-basis/account scope before testing. Preserve response type discrepancies.
- Payment dimensions requires Payment Cloud Service (20.1.11+), not SPI. Accounts
  require one locRef; account holders has no location selector and requires explicit
  --organization-wide approval/acknowledgement, even with filters. No dates/cursors,
  all-location fallback or business writes. Both scoped live probes were rejected with
  HTTP 400/Oracle 33108 (documented permission denial); preserve actual status/exit 11.
  Successful payment-dimension data behavior remains unverified; no automatic retry.
  Protect codes, contact/address and statement-name data; no status/compliance inference.
- Labor time cards requires locRef and busDt or postedDt or both (AND). Choose the date
  basis from user intent; ask if ambiguous. Never alias incorrect PostedDt casing.
  empNum/extPayrollID are optional and mutually exclusive; adjustments are explicit.
  Requires 20.2+ and payroll preprocessing. Scoped business-date metadata reads were
  empty; populated cards, posted dates, employee filters, cursors and adjustments remain
  unverified. Get narrow scope before querying employee/payroll data. No writes, payroll math, snapshot/finality
  claims, polling, deduplication or automatic changedSinceUTC advancement.
- KDS details requires locRef/busDt, with optional transSinceUTC and common filter/
  projection/applicationName fields. Reuse transaction validation, not the five-field
  daily validator. Scoped KDS tests accepted offsetless seconds/fractions and rejected Z.
  Two locations returned order records; one was empty. Suborders/nested filters and
  cursor boundaries remain unverified. No bump/recall writes, inferred KPI math,
  deduplication or aliasing actualPrepTimeinSecs/example actualPrepTimeInSecs.
- Fiscal reads use the five-field location/date contract, not invoice/fiscal-date/cursor
  selectors. No issuance, signing, sequence/lock mutations or tax/compliance inference.
  Preserve embedded json and country-specific codes/dates. Invoices/control were empty
  live; totals had workstation records. Protect customer references, fiscalKey and blobs.
- Cash-management details uses the five-field locRef/busDt request, with no native
  RVC/receptacle/employee/cursor flags or business writes. Live data was empty; populated
  records/filtering remain unverified. Protect amounts, employee references and notes;
  never infer balances or overwrite returned actBusDate with the requested date.
- Regular daily totals require locRef and busDt, not open/closed selectors, native
  rvcNum or since-cursors. RVC filters must be explicit searchCriteria. The agent
  agrees a completed business date before live reconciliation tests; the CLI never
  infers finality, fetches control totals or sums sales/tax/tips/combos itself.
- Quarter-hour totals (20.1.16+) use locRef/busDt and the regular five-field request,
  with no native RVC, quarter or time-window selector. Never convert slot metadata to
  guessed timestamps, fill gaps, collapse day parts or locally roll up values. Tested
  nested slot/item filters retained nonmatching children; some also changed the returned
  subset. Do not assume consistent pruning or unchanged whole parents. Seven non-payroll
  RVC filters passed; populated job-code data/filtering remains unverified.
- Control daily totals requires exactly one open/closed/union date and optional native
  integer RVC; no closed-only flag or since-cursor. Match the date basis to user intent.
  Tested control responses use lastUpdateUTC/lastUpdateLcl, not Swagger's lastUpdated
  names; projecting lastUpdatedUTC fails. Never silently rename fields or retry.
- Transactions require one explicit location and business-date selection; guest
  checks accepts exactly one open/closed/union date. Cursors never replace dates,
  are forwarded unchanged as UTC, and are not persisted/advanced automatically.
  No implicit date lookup, polling, pagination, aggregation or reconciliation.
- The agent must choose the transaction date-selection basis from the user's intent,
  asking when ambiguous. Open-date matches opened/reopened checks, closed-date matches
  closed/reopen-closed checks, and union-date matches either. These are not current
  open/closed status filters; closed-only is separate. Do not silently default the
  basis or sum union-date results across dates without accounting for repeated checks.
- Recommend offsetless UTC cursors: the tested deployment rejects trailing Z on all
  four cursor endpoints. Never silently strip Z or retry. Non-sales/waste boundaries
  were inclusive. Nested guest-check line filters retained nonmatching sibling lines;
  do not assume child-array pruning. See docs/POS-TRANSACTIONS.md for scoped findings.
- Three pillars: safe auth/tokens, explicit requests, verbatim API data. Data bodies
  above 16,384 decoded bytes OR 500 lines are saved unchanged; stdout returns a compact
  file receipt. Smaller bodies remain exact stdout bytes. All data calls must use
  src/responses.ts. No output-mode flags, agent detection or silent truncation.
- Local commands keep JSON envelopes; diagnostics go to stderr. HTTP error exit codes
  survive file delivery. Auth responses never go through data export handling.
- BI uses id_token, not access_token. The enterprise short name always comes from the
  client ID (Base64 of <short name>.<UUID>; owner decision 2026-12-10): there is no --org
  option, and a short name stored or supplied any other way is ignored. Send the client ID
  unchanged. Preserve Oracle cookies, client-ID padding and username case.
- State belongs in fixed per-user BiCli application data, separate from STS. No
  application environment-variable configuration or user-facing directory override.
- Passwords are used for login only. Use supplied credentials for authorized login;
  do not save/echo them or infer password expiry from HTTP 401 alone. A password is only
  needed to obtain tokens, which then renew themselves, so a temporary one is fine: do not
  comment on how it was shared, advise changing it or explain password policy, and do
  not add such warnings to help or docs.
- Before data calls, renew all due company profiles: success +24h, failure +1h.
  Remove known-expired token sets without refresh, preserving configuration/selection.
  No data retries, redirects or TLS bypass. Lock auth mutations and persist each
  rotated token set atomically. Preserve complete recovery copies on rename failure.
- Keys are enterpriseShortname@lowercaseAuthHostname, the short name read from the client
  ID; never guess from shorthand. Pin the active key per operation. Select/delete require
  exact keys; confirm deletion intent. Successful login saves/selects; failed login
  preserves profiles. Config prepares login without changing saved tokens. Duplicate
  same-user/company/hostname logins report saved expiry rather than authenticating again.
- Successful non-quiet data calls check npm at most once per 24h (1-second timeout),
  notifying only on stderr when newer. No automatic installs or data output/exit changes.
  Local/help/auth/dry-run commands stay offline. bi version --check forces a lookup;
  unavailable does not mean current. New releases require explicit publication authorization.
- Do not commit, push, publish, create releases or delegate unless requested.
- Never reuse STS credentials/tokens or invoke live BI calls without user authorization.
- Location discovery requires explicit --all-locations when locRef is omitted.
  Never turn location-scoped approval into organization-wide queries. Do not guess
  location references or business dates. Preserve searchCriteria verbatim; the tested
  deployment requires a where prefix. --include is projection, not additive.
- Tests use synthetic loopback mocks and internal isolated stores. Never place secrets,
  tenant data, API dumps or local references in source, tests, docs or npm packages.
- /references/ and generated dist/node_modules are ignored; never publish their contents.
- Keep docs/help/tests aligned. UTF-8, LF, two spaces, no em dashes in new project content.
- Before declaring ready: npm test; npm run test:package; node bin/bi.js --help.

Nine groups: aggregations, cash-management, fiscal-transactions, kitchen-performance,
labor, payment-dimensions, payment-transactions, pos-dimensions, pos-transactions.
