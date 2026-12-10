import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { areas } from '../dist/areas/index.js';
import { setup, tokens, clientId, clientIdFor } from './helpers.mjs';

test('nine areas retain Oracle terminology; POS dimensions and transactions are implemented', async t => {
  assert.deepEqual(areas.map(a => a.name), ['aggregations', 'cash-management', 'fiscal-transactions', 'kitchen-performance', 'labor', 'payment-dimensions', 'payment-transactions', 'pos-dimensions', 'pos-transactions']);
  const s = await setup(t);
  for (const area of areas) {
    const result = await s.run([area.name, '--help']); assert.equal(result.code, 0);
    assert.ok(result.stdout.includes(area.oracleName));
    if (area.name === 'pos-dimensions') assert.match(result.stdout, /16 BI JSON POST queries/);
    else if (area.name === 'pos-transactions') assert.match(result.stdout, /seven location\/date-scoped BI JSON POST queries/);
    else if (area.name === 'aggregations') assert.match(result.stdout, /all 12 daily and eight quarter-hour totals/);
    else if (area.name === 'cash-management') assert.match(result.stdout, /location\/business-date-scoped detail query/);
    else if (area.name === 'payment-transactions') assert.match(result.stdout, /five explicit scope\/date queries/);
    else if (area.name === 'payment-dimensions') assert.match(result.stdout, /two Payment Cloud Service queries/);
    else if (area.name === 'labor') assert.match(result.stdout, /sensitive time-card reads/);
    else if (area.name === 'kitchen-performance') assert.match(result.stdout, /explicit location\/business-date KDS details/);
    else if (area.name === 'fiscal-transactions') assert.match(result.stdout, /three explicit location\/business-date queries/);
    else assert.match(result.stdout, /not implemented/);
  }
  const endpoints = await s.run(['endpoints']);
  assert.equal(JSON.parse(endpoints.stdout).data.dataEndpoints.length, 56);
  assert.equal(JSON.parse(endpoints.stdout).data.areas.filter(area => area.implemented).length, 9);
  const aggregation = JSON.parse(endpoints.stdout).data.areas.find(area => area.name === 'aggregations');
  assert.equal(aggregation.implemented, true); assert.equal(aggregation.partiallyImplemented, false);
  assert.deepEqual(aggregation.plannedSections, []);
  assert.deepEqual(aggregation.implementedSections, ['daily', 'quarter-hour']);
  assert.equal((await s.run(['pos-transactions', 'guest-checks', 'list'])).code, 6);
  assert.equal((await s.run(['payment-transactions', 'unknown'])).code, 6);
  assert.equal(s.calls.length, 0);
});
test('login help says what the password is for and tells agents to use it without comment', async t => {
  const s = await setup(t);
  const help = (await s.run(['auth', 'login', '--help'])).stdout.replace(/\s+/g, ' ');
  assert.match(help, /The password is used only for this login, to obtain tokens\. It is never saved\./);
  assert.match(help, /A temporary password is fine, and changing it afterwards does no harm\./);
  assert.match(help, /do not comment on how it was shared, advise changing it or explain password policy/);
  assert.match(help, /Never echo or save passwords/);
  assert.doesNotMatch(help, /shell history|process listing/i);
  const guide = (await readFile(new URL('../docs/AUTHENTICATION.md', import.meta.url), 'utf8')).replace(/\s+/g, ' ');
  assert.match(guide, /A temporary password is fine/); assert.doesNotMatch(guide, /shell history|process listing/i);
  assert.match(JSON.parse(await readFile(new URL('../catalog/tool.json', import.meta.url), 'utf8')).agentGuidance, /a temporary password is fine/);
  assert.equal(s.calls.length, 0);
});

test('configuration reads the short name from the client ID, keeps the client ID exactly, and has no --org', async t => {
  const s = await setup(t);
  await s.store.mutate(async state => { state.tokens = tokens(); });
  const map = clientIdFor('MAP');
  const result = await s.run(['auth', 'config', '--client-id', map, '--username', 'CasePreserved']);
  assert.equal(result.code, 0, result.stderr);
  const saved = await s.store.load(); assert.equal(saved.auth.orgName, 'MAP'); assert.equal(saved.auth.clientId, map);
  assert.match(map, /=$/); // padding kept as given
  assert.equal(saved.auth.username, 'CasePreserved'); assert.equal(saved.tokens, undefined);
  const before = await readFile(s.store.file, 'utf8');
  for (const args of [['auth', 'config', '--org', 'EXPLICIT'], ['auth', 'config', '--client-id', map, '--org', 'MAP'], ['auth', 'login', '--password', 'synthetic', '--org', 'MAP']]) {
    const refused = await s.run(args); assert.equal(refused.code, 6, args.join(' ')); assert.match(refused.stderr, /Invalid command or arguments|unknown option/i);
  }
  for (const bad of ['opaque-synthetic==', Buffer.from('MAP-without-uuid').toString('base64'), Buffer.from('.00000000-0000-4000-8000-000000000002').toString('base64'), 'TUFQ.']) {
    const refused = await s.run(['auth', 'config', '--client-id', bad]); assert.equal(refused.code, 6, bad);
    assert.match(refused.stderr, /Client ID must be the Base64 encoding of <enterprise short name>\.<UUID>/);
  }
  assert.equal(await readFile(s.store.file, 'utf8'), before);
  assert.doesNotMatch((await s.run(['auth', 'config', '--help'])).stdout, /--org/);
  assert.equal(s.calls.length, 0);
});
test('a saved profile follows its client ID: a different stored short name moves it with its tokens', async t => {
  const s = await setup(t);
  const host = new URL(s.url).hostname, map = clientIdFor('MAP');
  const profile = (org, idToken, obtainedAt) => ({ schemaVersion: 1, auth: { authUrl: s.url, apiUrl: s.url, clientId: map, orgName: org, username: 'Synthetic_User' },
    tokens: { ...tokens(), idToken, obtainedAt }, refreshAfter: new Date(Date.now() + 3_600_000).toISOString() });
  const older = new Date(Date.now() - 60_000).toISOString(), newer = new Date().toISOString();
  await writeFile(s.store.file, JSON.stringify({ schemaVersion: 2, product: 'bi', activeCompany: `map@${host}`, companies: { [`map@${host}`]: profile('map', 'lower-id', newer) } }));
  let registry = await s.store.loadCompanies();
  assert.deepEqual(Object.keys(registry.companies), [`MAP@${host}`]); assert.equal(registry.activeCompany, `MAP@${host}`);
  assert.equal(registry.companies[`MAP@${host}`].auth.orgName, 'MAP'); assert.equal(registry.companies[`MAP@${host}`].tokens.idToken, 'lower-id');
  const status = JSON.parse((await s.run(['auth', 'status'])).stdout).data;
  assert.equal(status.activeCompany, `MAP@${host}`); assert.equal(status.state, 'valid');
  // Two profiles that meet on one key: the one already under it is kept, and stays active.
  await writeFile(s.store.file, JSON.stringify({ schemaVersion: 2, product: 'bi', activeCompany: `map@${host}`,
    companies: { [`map@${host}`]: profile('map', 'lower-id', newer), [`MAP@${host}`]: profile('MAP', 'upper-id', older) } }));
  registry = await s.store.loadCompanies();
  assert.deepEqual(Object.keys(registry.companies), [`MAP@${host}`]); assert.equal(registry.activeCompany, `MAP@${host}`);
  assert.equal(registry.companies[`MAP@${host}`].tokens.idToken, 'upper-id');
  // An old profile without a client ID carries no short name.
  await writeFile(s.store.file, JSON.stringify({ schemaVersion: 2, product: 'bi', activeCompany: null, companies: {}, pending: { schemaVersion: 1, auth: { authUrl: s.url, orgName: 'Ignored' } } }));
  assert.equal((await s.store.load()).auth.orgName, undefined);
  assert.equal(s.calls.length, 0);
});
test('identical settings keep saved tokens; changed endpoints prepare token-free login configuration', async t => {
  const s = await setup(t); await s.store.mutate(async state => { state.tokens = tokens(); });
  assert.equal((await s.run(['auth', 'config', '--client-id', clientId])).code, 0);
  assert.ok((await s.store.load()).tokens);
  assert.equal((await s.run(['auth', 'config', '--api-url', 'https://reports.example.invalid'])).code, 0);
  assert.equal((await s.store.load()).tokens, undefined);
});
test('status and show never print token values and status is explicitly local-only', async t => {
  const s = await setup(t); await s.store.mutate(async state => { state.tokens = tokens(); });
  for (const command of ['status', 'show']) {
    const result = await s.run(['auth', command]); assert.equal(result.code, 0);
    assert.doesNotMatch(result.stdout, /synthetic-id|synthetic-refresh/);
    if (command === 'status') assert.equal(JSON.parse(result.stdout).data.serverValidated, false);
  }
  assert.equal(s.calls.length, 0);
});
test('invalid flags/configuration and missing credentials fail locally without touching tokens', async t => {
  const s = await setup(t);
  assert.equal((await s.run(['auth', 'login'])).code, 6);
  assert.equal((await s.run(['auth', 'login', '--password', ''])).code, 6);
  await s.store.mutate(async state => { state.tokens = tokens(); });
  const before = await readFile(s.store.file, 'utf8');
  for (const args of [
    ['auth', 'refresh', '--timeout', 'NaN'],
    ['auth', 'config', '--auth-url', 'http://idm.example.invalid'],
    ['auth', 'config', '--auth-url', 'https://secret@example.invalid'],
    ['auth', 'config', '--api-url', 'https://example.invalid/?query=x'],
    ['auth', 'config', '--org', 'Synthetic'], ['auth', 'config', '--client-id', ' '], ['--state-dir', 'unused', 'auth', 'status'],
    ['auth', 'login', '--password', 'synthetic', '--insecure'],
  ]) { const result = await s.run(args); assert.equal(result.code, 6, JSON.stringify(args)); assert.equal(result.stdout, ''); }
  assert.equal(s.calls.length, 0); assert.equal(await readFile(s.store.file, 'utf8'), before);
});
test('missing saved refresh token has its own exit code and makes no call', async t => {
  const s = await setup(t); const result = await s.run(['auth', 'refresh']);
  assert.equal(result.code, 8); assert.equal(s.calls.length, 0);
});
test('restore validates BI schema, protects configured state and never imports STS state', async t => {
  const s = await setup(t), file = path.join(s.directory, 'backup.json');
  const old = await s.store.load(); await writeFile(file, JSON.stringify({ ...old, tokens: tokens() }));
  assert.equal((await s.run(['auth', 'restore', '--file', file])).code, 12);
  assert.equal((await s.run(['auth', 'restore', '--file', file, '--force'])).code, 0);
  assert.ok((await s.store.load()).tokens.idToken);
  const before = await readFile(s.store.file, 'utf8');
  await writeFile(file, JSON.stringify({ auth: old.auth, tokens: { accessToken: 'STS-SECRET' } }));
  const result = await s.run(['auth', 'restore', '--file', file, '--force']);
  assert.equal(result.code, 12); assert.doesNotMatch(result.stderr, /STS-SECRET/);
  assert.equal(await readFile(s.store.file, 'utf8'), before);
  assert.equal(s.calls.length, 0);
});
