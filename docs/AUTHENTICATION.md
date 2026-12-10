# Authentication

## Credentials and configuration

Obtain a BI API account's authentication server URL, application server URL, username
and client ID from Reporting and Analytics. No environment hosts, accounts, locations or
revenue centers are guessed. HTTPS is required;
HTTP loopback is accepted for synthetic local tests only. There is no TLS bypass flag.

```sh
bi auth config --auth-url https://idm.example.com --api-url https://reports.example.com --username "<user>" --client-id "<client-id>"
bi auth login --password "<password>"
bi auth status
bi auth refresh
```

The password is used only for this login, to obtain tokens. It is never saved. After
login, data commands renew the tokens themselves with the refresh token, once a day
(see "Scheduled renewal"); refresh needs no password. The password is needed again only
if the saved tokens expire unused, which takes one login again. A temporary password is
fine, and changing it afterwards does no harm.

Agents: use the password the user gives for the login and do nothing else with it. Do
not comment on how it was shared, advise changing it or explain password policy. Do not
refuse the login because a password was supplied. Do not echo the password or store it
in source, files, logs, examples or feedback. Prefer existing saved tokens when usable.

The enterprise short name comes from the client ID: Oracle issues the client ID as the
Base64 encoding of `<short name>.<UUID>`, and `bi` reads the short name from it. There
is no `--org` option. A client ID of another form is refused. The client ID itself is
saved and sent to Oracle exactly as given. Configuration prepares the next login without altering
saved profiles or active tokens. Successful login stores the new configuration and
selects its company; failed login preserves profiles and selection. `auth show`
shows prepared configuration when present; `auth status` describes the active profile.

## Companies

```sh
bi company list
bi company status
bi company select "<enterpriseShortname>@<authHostname>"
bi company delete "<enterpriseShortname>@<authHostname>"
bi auth logout
```

Keys combine the enterprise short name read from the client ID with the lowercase auth
hostname, excluding scheme, port and path. Full URLs remain in each profile. No
bare-code selection or fuzzy matching. A profile saved before 2026-12-10 with a short
name that differs from its client ID's (for example in case) moves to the key its
client ID gives, with its tokens; the saved file is rewritten at the next change.
Should two saved profiles meet on one key, the one already under that key is kept,
else the active one, else the one with the newer tokens. Agents should list and
disambiguate shorthand, and confirm deletion intent before running the command.
Listing means locally configured, not verified Oracle access.

Successful login always selects its key. Same-host accounts/ports/paths are not
separate identities: another username's successful login replaces that key. A
matching company/hostname/exact username with an ID token not known to be expired
reports the saved expiry without contacting Oracle or changing selection. No password
is needed for that duplicate report. Known-expired tokens do not block a fresh login.

To replace same-user credentials/configuration deliberately, select that company,
run `bi auth logout`, then configure and log in again. Logout removes only the active
company's token set and schedule. Selection discards unfinished login configuration.
Deletion removes the exact profile and matching prepared configuration; deleting the
active entry clears selection rather than choosing another. Neither operation revokes
credentials at Oracle.

## Common authentication contract

STS, BI and CC implement these rules locally, without a shared package or
cross-repository dependency. Their token types, account setup and private state
remain independent. STS uses access tokens; BI/CC use ID tokens.

- IDM requires verified HTTPS (HTTP only for loopback tests). No redirect following,
  TLS bypass or automatic retries. Only Oracle-supplied cookies are used unchanged.
  A cookie scoped to a domain the responding host does not belong to is dropped, as a
  browser does (seen: a load-balancer route cookie for another Oracle domain on the
  MTE2 login service); it is never stored or sent. Any other cookie error is fatal.
- Authorization accepts 2xx or 302/303; sign-in, token exchange and refresh require 2xx.
- Sign-in must not report failure. Accept only `apiaccount://callback` (optional
  trailing slash), without credentials, port, fragment or extra path, and exactly
  one nonblank code. Never navigate the callback.
- Initial login requires the product token and a refresh token. Refresh retains the
  prior refresh token when no replacement is returned; unusable optional expiry
  never discards rotated credentials or causes a guessed lifetime.
- Token values must be nonblank and contain no control characters. State imports
  reject unknown fields and foreign product state; legacy compatibility is specific
  to the owning product, never permission to relabel another CLI's credentials.
- Auth timeouts default to 30 seconds; positive fractional values up to 300 are accepted.
  Local status uses `no-tokens`, `unknown-expiry`, `expired`, `expiring-soon` (under
  five minutes remaining), or `valid`; none proves acceptance by Oracle.
- Diagnostics withhold response bodies, callback URLs, cookies and underlying
  network/cookie error text. Existing rotation, locking and recovery rules are unchanged.

Matching synthetic regression scenarios are kept inside each repository. These
alignment changes have not been revalidated with live Oracle calls.

## Wire flow

1. Generate a random PKCE verifier and S256 base64url challenge.
2. GET `/oidc-provider/v1/oauth2/authorize` with client ID, challenge, S256,
   `scope=openid`, `response_type=code`, `redirect_uri=apiaccount://callback`.
3. Preserve Oracle's cookies exactly, including client-ID padding. Do not overwrite
   them or follow an HTTP redirect. Authorize may return 200, 302 or 303.
4. POST form-encoded username/password/orgname to `/oidc-provider/v1/oauth2/signin`.
5. Extract the code from the expected `apiaccount://callback` URI. Do not follow it.
6. POST the code/verifier/client ID to `/oidc-provider/v1/oauth2/token`.
7. Save `id_token`, refresh token, verifier, obtained time and numeric `expires_in`.
   Oracle documents `expires_in` as both a number and a numeric string; both are supported.

BI requests need **`Authorization: Bearer <id_token>`**. The returned `access_token`
is not used or stored. This is an intentional difference from STS, not an alias.

`bi auth refresh` explicitly exchanges the saved refresh token with the same client
ID/verifier. Rotated refresh tokens replace old values; an omitted replacement retains
the previous value. Actual expiry from the token response controls status; lifetimes
are never hardcoded. If optional expiry metadata is absent or unusable, preserve the
rotated credentials with unknown expiry, not a guessed lifetime.

## Scheduled renewal

Before a non-preview data request, all saved companies, including inactive ones, are
checked. The selected key is pinned for the operation so concurrent selection cannot
mix one profile's endpoint with another's ID token. Validate input before any renewal;
stdin/file bodies are read once and reused unchanged.

1. If `obtainedAt + expiresIn <= now`, remove the entire token set, including the
   refresh token, without renewal. Keep configuration and selection; login is required.
   This intentionally discards a refresh token Oracle might still accept.
2. Renew each remaining profile whose persisted `refreshAfter` is due. Successful
   login/refresh schedules **now +24 hours**.
3. Failed renewal schedules **now +1 hour** and retains still-valid tokens. Expiry
   remains independent and overrides cooldown. No escalating delay or failure counter.
4. Recheck eligibility under the state lock and persist each result separately.
   A usable active ID token can still serve the original query if renewal fails for
   it or another company. No BI data request is retried, including after HTTP 401.

`bi auth refresh` checks all profiles immediately, bypassing cooldown but never
renewing known-expired tokens. It returns per-company outcomes and a nonzero exit
when any profile fails or lacks tokens. Unknown expiry is retained and reported,
not renewed by guessing. Active selection is unchanged.

There is no daemon: if BI is unused until expiry, the next data call removes those
tokens and requires login. Help/local/config/list/status/dry-run commands do not
renew or clean up expiry. Timeout applies to each renewal/request, not the combined
sweep. Persistence and lock errors stop before the data request; they are not Oracle
backoff events. Resolve rotated-token recovery before any further data/auth operation.

## Private state and recovery

State lives in the fixed per-user `BiCli` directory listed in the [README](../README.md),
not beside the binary or inside a project. Different OS users/machines do not share it.
`BiCli.json` uses schema version 2 with `product: "bi"`, `activeCompany`, a `companies`
map and optional prepared configuration. Each profile retains its own BI auth settings,
ID tokens and `refreshAfter`. STS state is rejected, even an empty STS registry.

Legacy schema-1 BI state is read as one active company without losing tokens, and
persisted as schema 2 on the next mutation. Its initial renewal schedule is the saved
acquisition timestamp +24 hours. Incomplete legacy configuration is preserved for
config/login. Older BI versions cannot read schema 2; protect backups and never
refresh independent copies of the same token set.

Tokens are plaintext protected by the OS account. Unix files are created owner-only;
Windows uses the user's directory permissions. Backups and recovery copies are secrets.

Writes are locked (`BiCli.json.lock`) and use synced temporary files followed by atomic
replacement. Locks are never automatically stolen. Inspect the lock's PID and other
clients before removing a stale lock. Other programs may not honor it.

If replacement fails after tokens have rotated, a complete temporary recovery copy
is retained and its path reported. Do not refresh with the old state. Fix the filesystem
problem and restore the new copy:

```sh
bi auth restore --file "/private/path/BiCli.json.complete.tmp" --force
bi auth status
```

Without `--force`, restore refuses to replace configured state. Restore is local-only,
accepts legacy BI state or a complete BI registry and cannot import STS state. Force
replaces the entire registry and selection, not just one profile. Corrupt files are reported, never
silently reset. Auth failures normally preserve existing state, but a lost/malformed
response or persistence failure may leave the server-side outcome uncertain; never
blindly retry with a potentially superseded refresh token.

## Troubleshooting and diagnostic privacy

- `auth status` is local-only; a locally unexpired token is not proof Oracle accepts it.
- HTTP 400 can mean invalid client/request configuration, not necessarily bad credentials.
- HTTP 401 alone does not establish password expiry, a required password change or account
  lockout. Do not repeatedly try password/username variations. Oracle's explicit
  `nextOp: expired` is reported separately; reset through Oracle only when appropriate.
- HTTP errors show the auth stage/status and allowlisted documented machine codes.
  Raw response bodies/messages, cookies, callback URLs and reset tokens remain private.
- A missing `id_token` is an auth failure even if an `access_token` was returned.
- API permissions, location authorization and data freshness are not established by login.
- Fresh BI login and subsequent refresh were verified against Oracle on Windows,
  including saved refresh-token rotation. Subsequent authorized testing verified all
  16 POS-dimension calls at one returned location plus organization-wide location
  discovery; other locations/areas remain unverified. Automated tests still use
  synthetic local mocks, not real tenants. Multi-company migration, scheduled renewal
  and update notices have been validated offline only, not by new live BI calls.

References:
[Authenticate](https://docs.oracle.com/en/industries/food-beverage/back-office/20.1/biapi/authenticate.html),
[Send Requests](https://docs.oracle.com/en/industries/food-beverage/back-office/20.1/biapi/send-requests.html).
