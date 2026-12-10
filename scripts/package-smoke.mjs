import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const temp = mkdtempSync(path.join(tmpdir(), 'bi-package-'));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run through npm run test:package');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
function npmCommand(args) {
  const result = spawnSync(process.execPath, [npm, ...args], { encoding: 'utf8' });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr);
  return result.stdout;
}
try {
  const [packed] = JSON.parse(npmCommand(['pack', '--ignore-scripts', '--json', '--pack-destination', temp]));
  const allow = new Set(['README.md', 'LICENSE', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md', 'package.json', 'bin/bi.js', 'docs/CLI.md', 'docs/AUTHENTICATION.md', 'docs/DEVELOPMENT.md', 'docs/POS-DIMENSIONS.md', 'docs/POS-TRANSACTIONS.md', 'docs/DAILY-TOTALS.md', 'docs/QUARTER-HOUR-TOTALS.md', 'docs/CASH-MANAGEMENT.md', 'docs/FISCAL-TRANSACTIONS.md', 'docs/KITCHEN-PERFORMANCE.md', 'docs/LABOR.md', 'docs/PAYMENT-DIMENSIONS.md', 'docs/PAYMENT-TRANSACTIONS.md', 'docs/RESPONSES.md']);
  for (const file of packed.files) assert.ok(allow.has(file.path) || /^dist\/(?:areas\/)?[a-z-]+\.(?:js|d\.ts)$/.test(file.path), `Unexpected package file: ${file.path}`);
  npmCommand(['install', '--prefix', temp, '--ignore-scripts', '--no-audit', '--no-fund', path.join(temp, packed.filename)]);
  const shim = path.join(temp, 'node_modules', '.bin', process.platform === 'win32' ? 'bi.cmd' : 'bi');
  const execute = args => process.platform === 'win32'
    ? spawnSync(`"${shim}" ${args.join(' ')}`, { encoding: 'utf8', shell: true })
    : spawnSync(shim, args, { encoding: 'utf8' });
  const version = execute(['--version']); assert.equal(version.status, 0, version.stderr); assert.equal(version.stdout.trim(), pkg.version);
  const help = execute(['auth', 'login', '--help']); assert.equal(help.status, 0, help.stderr); assert.match(help.stdout, /--password/);
  const rootHelp = execute(['--help']); assert.equal(rootHelp.status, 0); assert.doesNotMatch(rootHelp.stdout, /--state-dir|--insecure/);
  const dimensionsHelp = execute(['pos-dimensions', 'locations', 'list', '--help']);
  assert.equal(dimensionsHelp.status, 0, dimensionsHelp.stderr);
  assert.match(dimensionsHelp.stdout, /--all-locations/); assert.match(dimensionsHelp.stdout, /--dry-run/);
  assert.match(dimensionsHelp.stdout, /check npm daily/);
  const companyHelp = execute(['company', '--help']); assert.equal(companyHelp.status, 0); assert.match(companyHelp.stdout, /select/);
  const updateHelp = execute(['version', '--help']); assert.equal(updateHelp.status, 0); assert.match(updateHelp.stdout, /--check/);
  const transactionHelp = execute(['pos-transactions', 'guest-checks', 'list', '--help']);
  assert.equal(transactionHelp.status, 0, transactionHelp.stderr); assert.match(transactionHelp.stdout, /--closed-only/);
  assert.match(transactionHelp.stdout, /--changed-since-utc/); assert.match(transactionHelp.stdout, /exactly one/);
  const dailyHelp = execute(['aggregations', 'daily', 'operations', 'list', '--help']);
  assert.equal(dailyHelp.status, 0, dailyHelp.stderr); assert.match(dailyHelp.stdout, /--business-date/);
  assert.match(dailyHelp.stdout, /getOperationsDailyTotals/); assert.match(dailyHelp.stdout, /no retries/i);
  const controlHelp = execute(['aggregations', 'daily', 'control', 'list', '--help']);
  assert.equal(controlHelp.status, 0, controlHelp.stderr);
  assert.match(controlHelp.stdout, /--open-business-date/); assert.match(controlHelp.stdout, /--rvc-num/);
  assert.match(controlHelp.stdout, /lastUpdateUTC/);
  const quarterHelp = execute(['aggregations', 'quarter-hour', 'operations', 'list', '--help']);
  assert.equal(quarterHelp.status, 0, quarterHelp.stderr); assert.match(quarterHelp.stdout, /getOperationsQuarterHourTotals/);
  assert.match(quarterHelp.stdout, /20\.1\.16/); assert.match(quarterHelp.stdout, /Do not assume 96 returned rows/);
  const inventory = execute(['endpoints']); assert.equal(inventory.status, 0, inventory.stderr);
  assert.equal(JSON.parse(inventory.stdout).data.dataEndpoints.length, 56);
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'aggregations').implemented, true);
  const cashHelp = execute(['cash-management', 'details', 'list', '--help']);
  assert.equal(cashHelp.status, 0, cashHelp.stderr); assert.match(cashHelp.stdout, /getCashManagementDetails/);
  assert.match(cashHelp.stdout, /--business-date/); assert.match(cashHelp.stdout, /actBusDate is returned data/);
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'cash-management').implemented, true);
  for (const noun of ['invoices', 'totals', 'invoice-controls']) {
    const fiscalHelp = execute(['fiscal-transactions', noun, 'list', '--help']);
    assert.equal(fiscalHelp.status, 0, fiscalHelp.stderr); assert.match(fiscalHelp.stdout, /--business-date/);
    assert.match(fiscalHelp.stdout, /Never decode an embedded JSON string/);
  }
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'fiscal-transactions').implemented, true);
  const kitchenHelp = execute(['kitchen-performance', 'details', 'list', '--help']);
  assert.equal(kitchenHelp.status, 0, kitchenHelp.stderr);
  assert.match(kitchenHelp.stdout, /--trans-since-utc/); assert.match(kitchenHelp.stdout, /actualPrepTimeinSecs/);
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'kitchen-performance').implemented, true);
  const laborHelp = execute(['labor', 'time-cards', 'list', '--help']);
  assert.equal(laborHelp.status, 0, laborHelp.stderr);
  assert.match(laborHelp.stdout, /--posted-date/); assert.match(laborHelp.stdout, /--include-adjustments/);
  assert.match(laborHelp.stdout, /payroll preprocessing/);
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'labor').implemented, true);
  for (const noun of ['account-holders', 'accounts']) {
    const paymentHelp = execute(['payment-dimensions', noun, 'list', '--help']);
    assert.equal(paymentHelp.status, 0, paymentHelp.stderr);
    assert.match(paymentHelp.stdout, /Payment Cloud Service/);
    assert.match(paymentHelp.stdout, noun === 'account-holders' ? /--organization-wide/ : /--loc-ref/);
  }
  assert.equal(JSON.parse(inventory.stdout).data.areas.find(area => area.name === 'payment-dimensions').implemented, true);
  const paymentCases = [
    ['settlements', '--settlement-date', 'stlmtDt'], ['transactions', '--business-date', 'busDt'],
    ['payouts', '--booking-date', 'bookingDt'], ['payout-summary', '--payout-date', 'payoutDt'],
    ['chargebacks', '--record-date', 'recordDt'],
  ];
  for (const [noun, flag] of paymentCases) {
    const result = execute(['payment-transactions', noun, 'list', '--help']);
    assert.equal(result.status, 0, result.stderr); assert.ok(result.stdout.includes(flag));
    assert.match(result.stdout, /No charge\/refund\/cancel/);
  }
  assert.equal(JSON.parse(inventory.stdout).data.areas.filter(area => area.implemented).length, 9);
  const invalid = execute(['invalid-command']); assert.equal(invalid.status, 6); assert.equal(invalid.stdout, '');
  // State checks use installed modules and an isolated store, never real user data.
  const module = name => pathToFileURL(path.join(temp, 'node_modules/@muneris/bi-cli/dist', name)).href;
  const status = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     process.exitCode = await main(['node','bi','auth','status'], new StateStore(${JSON.stringify(path.join(temp, 'state'))}));`
  ], { encoding: 'utf8' });
  assert.equal(status.status, 0, status.stderr); assert.equal(JSON.parse(status.stdout).data.state, 'no-tokens');
  const preview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'preview-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','pos-dimensions','locations','list','--all-locations','--dry-run'], store);`
  ], { encoding: 'utf8' });
  assert.equal(preview.status, 0, preview.stderr);
  assert.equal(JSON.parse(preview.stdout).data.authorizationOmitted, true);
  assert.equal(JSON.parse(preview.stdout).data.scope, 'organization-wide');
  const transactionPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'transaction-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','pos-transactions','guest-checks','list','--loc-ref','synthetic','--business-date','2024-02-29','--closed-only','false','--rvc-num','9007199254740993','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(transactionPreview.status, 0, transactionPreview.stderr);
  assert.match(transactionPreview.stdout, /9007199254740993/);
  assert.equal(JSON.parse(transactionPreview.stdout).data.body.clsdGuestChecksOnly, false);
  assert.equal(JSON.parse(transactionPreview.stdout).data.authorizationOmitted, true);
  const dailyPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'daily-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','aggregations','daily','menu-items','list','--loc-ref','synthetic','--business-date','2024-02-29','--include','locRef,busDt,revenueCenters.rvcNum','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(dailyPreview.status, 0, dailyPreview.stderr);
  assert.deepEqual(JSON.parse(dailyPreview.stdout).data.body, { locRef: 'synthetic', busDt: '2024-02-29', include: 'locRef,busDt,revenueCenters.rvcNum' });
  assert.equal(JSON.parse(dailyPreview.stdout).data.authorizationOmitted, true);
  const controlPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'control-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','aggregations','daily','control','list','--loc-ref','synthetic','--open-business-date','2024-02-29','--rvc-num','9007199254740993','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(controlPreview.status, 0, controlPreview.stderr); assert.match(controlPreview.stdout, /9007199254740993/);
  assert.equal(JSON.parse(controlPreview.stdout).data.body.opnBusDt, '2024-02-29');
  assert.equal(JSON.parse(controlPreview.stdout).data.body.busDt, undefined);
  assert.equal(JSON.parse(controlPreview.stdout).data.authorizationOmitted, true);
  const quarterPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'quarter-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','aggregations','quarter-hour','operations','list','--loc-ref','synthetic','--business-date','2024-02-29','--include','locRef,busDt,revenueCenters.quarterHours.qtrHrNum','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(quarterPreview.status, 0, quarterPreview.stderr);
  assert.deepEqual(JSON.parse(quarterPreview.stdout).data.body, { locRef: 'synthetic', busDt: '2024-02-29', include: 'locRef,busDt,revenueCenters.quarterHours.qtrHrNum' });
  assert.equal(JSON.parse(quarterPreview.stdout).data.authorizationOmitted, true);
  const cashPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'cash-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','cash-management','details','list','--loc-ref','synthetic','--business-date','2024-02-29','--include','locRef,busDt,revenueCenters.cmDetails.cmItemNum','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(cashPreview.status, 0, cashPreview.stderr);
  assert.deepEqual(JSON.parse(cashPreview.stdout).data.body, { locRef: 'synthetic', busDt: '2024-02-29', include: 'locRef,busDt,revenueCenters.cmDetails.cmItemNum' });
  assert.equal(JSON.parse(cashPreview.stdout).data.authorizationOmitted, true);
  for (const noun of ['invoices', 'totals', 'invoice-controls']) {
    const fiscalPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import { main } from ${JSON.stringify(module('cli.js'))};
       import { StateStore } from ${JSON.stringify(module('state.js'))};
       const store = new StateStore(${JSON.stringify(path.join(temp, 'fiscal-state'))});
       await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
       process.exitCode = await main(['node','bi','fiscal-transactions',${JSON.stringify(noun)},'list','--loc-ref','synthetic','--business-date','2024-02-29','--include','locRef,busDt,revenueCenters.rvcNum','--dry-run'],store);`
    ], { encoding: 'utf8' });
    assert.equal(fiscalPreview.status, 0, fiscalPreview.stderr);
    assert.deepEqual(JSON.parse(fiscalPreview.stdout).data.body, { locRef: 'synthetic', busDt: '2024-02-29', include: 'locRef,busDt,revenueCenters.rvcNum' });
    assert.equal(JSON.parse(fiscalPreview.stdout).data.authorizationOmitted, true);
  }
  const kitchenPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const store = new StateStore(${JSON.stringify(path.join(temp, 'kitchen-state'))});
     await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
     process.exitCode = await main(['node','bi','kitchen-performance','details','list','--loc-ref','synthetic','--business-date','2024-02-29','--trans-since-utc','2024-02-29T10:00:00.1234567','--include','revenueCenters.rvcNum','--search-criteria','where equals(revenueCenters.rvcNum,7)','--application-name','Synthetic','--dry-run'],store);`
  ], { encoding: 'utf8' });
  assert.equal(kitchenPreview.status, 0, kitchenPreview.stderr);
  assert.deepEqual(JSON.parse(kitchenPreview.stdout).data.body, {locRef: 'synthetic', busDt: '2024-02-29', transSinceUTC: '2024-02-29T10:00:00.1234567', include: 'revenueCenters.rvcNum', searchCriteria: 'where equals(revenueCenters.rvcNum,7)', applicationName: 'Synthetic'});
  assert.equal(JSON.parse(kitchenPreview.stdout).data.authorizationOmitted, true);
  for (const dates of [['--business-date','2024-02-29'], ['--posted-date','2024-03-01'], ['--business-date','2024-02-29','--posted-date','2024-03-01']]) {
    const laborPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import { main } from ${JSON.stringify(module('cli.js'))};
       import { StateStore } from ${JSON.stringify(module('state.js'))};
       const store = new StateStore(${JSON.stringify(path.join(temp, 'labor-state'))});
       await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
       process.exitCode = await main(['node','bi','labor','time-cards','list','--loc-ref','synthetic',...${JSON.stringify(dates)},'--ext-payroll-id','000Synthetic','--include-adjustments','false','--changed-since-utc','2024-03-01T10:00:00.1234567','--dry-run'],store);`
    ], { encoding: 'utf8' });
    assert.equal(laborPreview.status, 0, laborPreview.stderr);
    const data = JSON.parse(laborPreview.stdout).data;
    assert.equal(data.authorizationOmitted, true); assert.equal(data.body.extPayrollID, '000Synthetic');
    assert.equal(data.body.includeAdjustments, false);
    assert.equal(data.body.changedSinceUTC, '2024-03-01T10:00:00.1234567');
    assert.equal(data.body.busDt, dates.includes('--business-date') ? '2024-02-29' : undefined);
    assert.equal(data.body.postedDt, dates.includes('--posted-date') ? '2024-03-01' : undefined);
  }
  for (const noun of ['account-holders', 'accounts']) {
    const scope = noun === 'account-holders' ? ['--organization-wide'] : ['--loc-ref', 'synthetic'];
    const paymentPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import { main } from ${JSON.stringify(module('cli.js'))};
       import { StateStore } from ${JSON.stringify(module('state.js'))};
       const store = new StateStore(${JSON.stringify(path.join(temp, 'payment-state'))});
       await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
       process.exitCode = await main(['node','bi','payment-dimensions',${JSON.stringify(noun)},'list',...${JSON.stringify(scope)},'--application-name','Synthetic','--dry-run'],store);`
    ], { encoding: 'utf8' });
    assert.equal(paymentPreview.status, 0, paymentPreview.stderr);
    const data = JSON.parse(paymentPreview.stdout).data;
    assert.equal(data.authorizationOmitted, true);
    assert.equal(data.scope, noun === 'account-holders' ? 'organization-wide' : 'location-scoped');
    assert.deepEqual(data.body, noun === 'account-holders' ? {applicationName: 'Synthetic'} : {locRef: 'synthetic', applicationName: 'Synthetic'});
  }
  for (const [noun, flag, field] of paymentCases) {
    const account = noun === 'payout-summary';
    const paymentPreview = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import { main } from ${JSON.stringify(module('cli.js'))};
       import { StateStore } from ${JSON.stringify(module('state.js'))};
       const store = new StateStore(${JSON.stringify(path.join(temp, 'payment-transaction-state'))});
       await store.save({schemaVersion:1,auth:{clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',apiUrl:'https://reports.example.invalid'}});
       process.exitCode = await main(['node','bi','payment-transactions',${JSON.stringify(noun)},'list',${JSON.stringify(account ? '--account-code' : '--loc-ref')},'000Synthetic',${JSON.stringify(flag)},'2024-02-29','--dry-run'],store);`
    ], { encoding: 'utf8' });
    assert.equal(paymentPreview.status, 0, paymentPreview.stderr);
    const data = JSON.parse(paymentPreview.stdout).data;
    assert.equal(data.authorizationOmitted, true);
    assert.equal(data.scope, account ? 'account/date-scoped' : 'location/date-scoped');
    assert.deepEqual(data.body, {[account ? 'acctCode' : 'locRef']: '000Synthetic', [field]: '2024-02-29'});
  }
  const delivery = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import http from 'node:http';
     import { main } from ${JSON.stringify(module('cli.js'))};
     import { StateStore } from ${JSON.stringify(module('state.js'))};
     const server = http.createServer((req,res) => { req.resume(); res.end(Buffer.alloc(20000,120)); });
     await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
     try {
       const store = new StateStore(${JSON.stringify(path.join(temp, 'delivery-state'))});
       await store.save({schemaVersion:1,auth:{apiUrl:'http://127.0.0.1:'+server.address().port,authUrl:'http://127.0.0.1:'+server.address().port,clientId:'c3ludGhldGljLjAwMDAwMDAwLTAwMDAtNDAwMC04MDAwLTAwMDAwMDAwMDAwMg==',username:'Synthetic_User'},
         tokens:{idToken:'synthetic-id',refreshToken:'synthetic-refresh',codeVerifier:'a'.repeat(43),obtainedAt:new Date().toISOString(),expiresIn:3600}});
       process.exitCode = await main(['node','bi','pos-dimensions','menu-items','list','--loc-ref','synthetic','--quiet'],store);
     } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }`
  ], { encoding: 'utf8', timeout: 30000 });
  assert.equal(delivery.status, 0, delivery.stderr);
  const receipt = JSON.parse(delivery.stdout);
  assert.equal(receipt.delivery, 'file'); assert.equal(receipt.bytes, 20000);
  assert.ok(receipt.path.startsWith(path.join(temp, 'delivery-state') + path.sep));
  assert.deepEqual(readFileSync(receipt.path), Buffer.alloc(20000, 120));
  const notice = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { notifyForUpdates } from ${JSON.stringify(module('updates.js'))};
     const directory = ${JSON.stringify(path.join(temp, 'update-state'))};
     let calls = 0;
     const check = async () => { calls++; return { updateAvailable: true, latestVersion: '99.0.0' }; };
     await notifyForUpdates(directory, ${JSON.stringify(pkg.version)}, check);
     await notifyForUpdates(directory, ${JSON.stringify(pkg.version)}, check);
     if (calls !== 1) throw Error('Expected one daily lookup');`
  ], { encoding: 'utf8', timeout: 10000 });
  assert.equal(notice.status, 0, notice.stderr); assert.equal(notice.stdout, '');
  assert.match(notice.stderr, /99\.0\.0 is available/);
  console.log(`${packed.filename}: ${packed.files.length} allowlisted files; installed shim/help/version/parser, isolated state, dimension/transaction/daily/control/quarter-hour/cash/fiscal/KDS/labor/payment-dimensions/payment-transactions dry-run, automatic file delivery and daily update notice verified.`);
} finally { rmSync(temp, { recursive: true, force: true }); }
