# Changelog

## Unreleased

- None.

## 0.2.0 - 2026-12-10

The enterprise short name now always comes from the client ID, and `--org` is gone.
This is a breaking change for commands that used `--org`.

- The enterprise short name always comes from the client ID, which Oracle issues as
  Base64 of `<short name>.<UUID>`. **The `--org` option of `bi auth config` is removed;
  a command given `--org` now fails** like any unknown option (exit 6): drop it. A client
  ID of another form is refused. A short name saved before is ignored: a saved login
  whose short name differs from its client ID's moves to the key its client ID gives,
  with its tokens, so no new login is needed.
- Login help, the authentication guide and the catalog's agent guidance say what the
  password is for: it is used only to obtain tokens and never saved, the tokens then
  renew themselves, so a temporary password is fine. Agents use it for the login and do
  not comment on how it was shared, advise changing it or explain password policy. The
  help's warning about shell history and process listings is removed. No change to
  behaviour.

## 0.1.2 - 2026-12-10

- Fix login on Oracle environments whose login service sends a cookie scoped to a
  domain the service's host does not belong to (seen: a load-balancer routing cookie on
  MTE2). `bi auth login` stopped at once with "IDM returned an invalid cookie". Such a
  cookie is now ignored, as a browser does: it is never stored or sent, and stderr says
  how many were ignored, without their contents. Every other cookie error still stops
  the login. This applies to login and refresh. Verified live with a login on MTE2.
- Publish the catalog bundle to the Muneris tools site as the last step of a release:
  catalog metadata, an exporter for four public documents and a publishing workflow.
  The release gate now runs the exporter before npm publication.
- No change to CLI commands, requests or responses.

## 0.1.1 - 2026-10-14

- Add the independent GitHub release pipeline: six platform/Node validation jobs,
  stable tag/version and npm-availability gates, then npm trusted publishing with
  provenance. Ordinary pushes do not publish; no long-lived npm tokens or sibling
  repository dependencies are used.

- Align authentication safety with the independently implemented STS/CC contract,
  without shared packages or cross-repository dependencies. Tighten callback
  port/fragment and token validation and sanitize cookie-jar failures.
- Report expiring-soon consistently and add 47 matching synthetic authentication
  scenarios. Preserve BI ID tokens, separate state, renewal and recovery behavior.
  These changes are offline-tested, not newly validated against live Oracle.

## 0.1.0 - 2026-10-13

- Prepare npm publication metadata for `@muneris/bi-cli`: remove the private package
  flag, set public scoped publish config, add repository/bugs/homepage/keywords, and
  document registry installation.
- Implement the five payment-transaction reports with distinct date bases, location scope
  or explicit account code for payout summary, and cursors only where documented.
  All 56 documented data endpoints across nine areas now have commands; no payment writes.
- Add contract/privacy/type-discrepancy guidance, synthetic route/scope/date/cursor/input/
  precision/renewal/identity/error tests, 128 MiB streams on all five routes and installed
  package checks. No live payment-transaction calls or reconciliation.

- Implement two Payment Cloud dimension reads, distinct organization-wide holder and
  location-scoped account contracts. Holders requires explicit --organization-wide;
  no invented date/cursor selectors, scope broadening or payment/account writes.
- Add scope/privacy guidance, schema fixtures, input/renewal/identity/error tests,
  128 MiB streams on both routes and installed-package checks. Eight areas/51 endpoints
  implemented. Two authorized status-only live probes returned HTTP 400/33108 (documented
  permission denial); successful data behavior remains unverified. No retries.

- Implement labor time-card reads with ten request fields: business/posted date or both
  (AND), mutually exclusive optional employee selectors, explicit adjustment boolean and
  unchanged changedSinceUTC. Seven areas/49 data endpoints implemented; no labor writes.
- Document contradictory required-date/casing and posted-date descriptions, current-state
  semantics and payroll preprocessing requirement. Add synthetic contracts, precision,
  selector/date/cursor/renewal/error/identity tests, 128 MiB streams and installed-package
  checks. Five scoped live metadata/input/error checks passed with empty time-card data;
  populated behavior remains unverified. No payroll reconciliation.

- Implement kitchen-performance details with all six documented request fields, explicit
  location/business date and unchanged optional transSinceUTC. Six areas/48 data endpoints
  are implemented. No KDS writes, KPI math, polling or cursor advancement.
- Add KDS contract, scope/cursor/input/renewal/identity/error tests, 128 MiB streams and
  installed-package checks. Thirteen scoped probes verified two populated order responses,
  one empty location, RVC filtering, input modes and hash-verified exports. Offsetless
  cursors passed; Z failed 400/33205. Suborders and cursor boundaries remain unverified.

- Implement three fiscal reads (invoices, totals, invoice-controls), all five documented
  request fields, explicit location/date and shared company/response handling. Five
  task areas and 47 data endpoints are implemented; no fiscal writes or interpretation.
- Add public request fixtures, synthetic scope/input/precision/renewal/identity/error
  tests, 128 MiB streams and installed-package checks. Scoped totals returned workstation
  data; invoice/control results were empty. Document schema/example fiscal-date spelling
  and embedded-json type discrepancies without aliases or parsing.

- Implement read-only `cash-management details list` with all five documented request
  fields, explicit location/date and shared preflight/renewal/delivery. Four task areas
  and 44 data endpoints are implemented; no cash-management writes or balance math.
- Add public request contract, synthetic validation/input/precision/identity/renewal/
  error tests, 128 MiB plain/compressed streaming and installed-package coverage.
  Scoped cash functionality probes passed with empty results; populated cash data and
  filters remain unverified. No scope expansion or numerical reconciliation.

- Extend scoped quarter-hour functionality coverage with 24 successful identifier-only
  probes: item/combo projections, metadata and six RVC filters against stable baselines.
  Document varying nested-child selection behavior without local pruning or rewriting;
  financial reconciliation and populated job-code data remain outside this coverage.

- Implement all eight 20.1.16+ quarter-hour aggregation reads, with explicit locRef/busDt,
  unchanged filters/projections and shared company/delivery handling. All twenty
  aggregation endpoints are implemented, for 43 total data calls across three areas.
  No time-window inference, UTC conversion, gap filling, pruning or local roll-up.
- Add public quarter-hour request contracts, synthetic validation/input/renewal/identity/
  error tests, 128 MiB plain/compressed streaming and installed-package checks. Scoped
  live functionality probes passed; nested slot predicates retained sibling quarters,
  job-code results were empty, and numbers were not reconciled.

- Add control daily totals with exactly one open/closed/union date, optional native
  integer RVC and shared filters/projections/input/delivery. All twelve daily-total
  endpoints are now implemented; no automatic reconciliation or completion inference.
- Scoped control functionality checks passed. Document observed lastUpdateUTC/Lcl
  versus Swagger lastUpdatedUTC/Lcl spelling: the documented UTC projection failed
  with HTTP 400. No automatic field renaming, projection rewrite or retry.

- Implement eleven regular daily-total reads under `aggregations daily`, including
  operational, menu/combo, discount, service-charge, tender, tax, order, employee and
  job-code totals. Require explicit locRef/busDt; no default dates, native RVC flag,
  cursors, hidden filters or local reconciliation. Reuse pinned-company execution.
- Initially label aggregations as partial; quarter-hour implementation now completes it.
  Add public request-contract, synthetic route/validation/renewal/input/error tests,
  installed-package checks and 128 MiB plain/compressed daily streaming coverage.
  Scoped functionality spot checks passed on all eleven routes, with representative
  filters/projections, JSON input, renewal, file delivery and API rejection handling.
  Empty job-code data and numerical reconciliation remain unverified.

- Implement seven POS-transaction read-only POST commands: guest checks, non-sales,
  journal logs, waste, check/line-item extensibility and SPI payments. Require explicit
  location and date, preserve unknown fields and exact numbers, and validate native
  selectors/cursors without defaults or automatic date/location loops.
- Require exactly one guest-check date despite Swagger's contradictory required list.
  Distinguish cloud-change and transaction-time cursors, forwarding UTC spelling and
  fractions unchanged; no cursor persistence, polling, aggregation or reconciliation.
- Share pinned-company renewal, one-read JSON/file/stdin input, response delivery and
  update notices across dimensions/transactions. Add schema, selector, error, package
  and 128 MiB plain/compressed transaction-stream tests. Authorized scoped live reads
  covered all seven endpoints; empty line-item extensibility leaves its populated-data
  behavior unverified.
- Document live compatibility: offsetless UTC seconds/fractions accepted, trailing Z
  rejected by all four cursor endpoints, inclusive non-sales/waste cursor boundaries,
  and nested guest-check predicates retaining nonmatching sibling lines. Preserve
  caller input and Oracle output; never normalize/retry a rejected cursor or locally
  prune returned child arrays. Add synthetic regressions for those guarantees.

- Mirror STS company management with BI-specific identity: explicit enterprise
  shortname plus lowercase auth hostname, opaque client IDs and ID tokens only.
  Add exact-key list/status/select/delete, active-only logout, schema-1 migration
  to a BI-only schema-2 registry, staged config and duplicate-login detection.
  Successful login saves/selects; failed login preserves profiles and selection.
- Before data calls, renew all due profiles (+24h success, +1h failure), persisting
  rotations separately under lock. Remove expired token sets without refreshing;
  retain configuration and selection. Manual refresh bypasses cooldown for all
  profiles. Pin the active key and read input once to prevent cross-company mixing.
- Preserve rotated credentials when optional expiry metadata is unusable, reporting
  unknown expiry instead of guessing. Actual expiry comes from Oracle, not a fixed TTL.
- Add explicit `bi version --check` and daily update notices after successful
  non-quiet data calls. Use a 1-second automatic lookup timeout, stderr-only notices
  and isolated local scheduling; never install updates or change data output/exit codes.
  Help/local/auth/dry-run commands stay offline; failures remain advisory. An unavailable
  npm lookup is not proof the installed version is current.
- Add offline tests for company migration/isolation, renewal/backoff/expiry, lock
  rechecks, full-registry recovery, pinned selection and update-notice behavior.
  These changes do not authorize or claim new live BI testing.

- Scaffold TypeScript/Node CLI with nine Oracle BI task areas and daily/quarter-hour
  aggregation subdivisions; seven areas remain planned after adding transactions.
- Implement all 16 POS-dimension read-only POST calls, explicit location/all-location
  scope, Oracle search/projection, menu-price dates, JSON/file/stdin input and dry-run.
  Preserve raw response bytes and exact request numbers; no data retries or redirects.
- Cross-check paths/request fields against Oracle Swagger version 2025.09.22.
- Verify all 16 scoped calls and organization-wide location discovery live on Windows.
  Also verify where-prefixed filtering/projection and an explicit menu-price date range.
  The tested deployment rejects bare equals(...) filters; expressions remain verbatim.
- Broader live option comparisons found Oracle compatibility differences: latest-business-date
  rejects include/searchCriteria despite Swagger, negation requires !equals(...) rather
  than !(equals(...)), and price-date ranges are not reliable as-of snapshots.
  Document the observed behavior without dropping options or rewriting requests.
- Centralize automatic verbatim data delivery: above 16 KiB or 500 decoded lines,
  stream to a protected retained file and return a compact JSON reference. Smaller
  responses stay inline; error exit codes remain unchanged. No mode flags or truncation.
  Auth parsing/persistence remains separate. This changes stdout for large responses.
- Verify threshold/compression/error/cleanup cases, Windows file protection and exact
  128 MiB response hashes with bounded memory; update agent/script guidance.
- Add offline coverage for absolute query deadlines, option boundaries, UTF-8 BOM input,
  explicit overrides and unchanged unsupported-field responses.
- Implement PKCE S256 login, verbatim Oracle cookies, BI id_token storage, explicit
  refresh, token rotation and safe auth diagnostics.
- Add separate fixed per-user BI state, schema validation, atomic persistence, locks,
  complete recovery copies, local status/show and protected restore.
- Add offline mocks, package/shim checks and six-platform/Node CI configuration.
- Verify live BI login and subsequent refresh on Windows, including persisted token
  rotation. Data-query testing does not imply access to untested locations or areas.
