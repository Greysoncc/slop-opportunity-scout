import { test } from 'node:test';
import assert from 'node:assert/strict';
import { units, vaultReport, closingIssues, issueReport, scanFunding } from '../src/scout.js';

test('asset amounts retain precision beyond Number limits', () => {
  assert.equal(units('9007199254740993123456', 6), '9007199254740993.123456');
  assert.equal(units('200000000', 6), '200');
  assert.equal(units('1', 6), '0.000001');
  assert.equal(units('0', 6), '0');
  assert.equal(units('100', 0), '100');
  assert.throws(() => units('-1', 6));
});
test('stale, future and missing timestamps cannot look fresh', () => {
  const now = Date.parse('2026-01-01T01:00:00Z');
  for (const observedAt of ['2026-01-01T00:00:00Z', '2026-01-01T02:00:00Z', undefined]) {
    assert.equal(vaultReport({ staleAfterMs: 60000, snapshots: [{freeBalance:'1',assetDecimals:6,observedAt}] }, now)[0].fresh, false);
  }
  assert.equal(vaultReport({staleAfterMs:60000,snapshots:[{freeBalance:'1',assetDecimals:6,observedAt:'2026-01-01T00:59:30Z'}]},now)[0].fresh,true);
});
test('closing references respect repository boundaries', () => {
  assert.deepEqual(closingIssues('Fixes #4. Closes owner/repo#5. Resolves https://github.com/owner/repo/issues/6. Fixes other/repo#4. Related #7', 'owner/repo'), [4,5,6]);
  assert.deepEqual(closingIssues(null, 'owner/repo'), []);
});
test('issue report excludes PRs and includes assignees and explicit overlaps', () => {
  const rows = issueReport([{number:4,title:'Bug',assignees:[{login:'alice'}]},{number:9,pull_request:{}}], [{body:'Fixes #4',html_url:'https://github.com/o/r/pull/8'}], 'o/r');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].assignees,['alice']);
  assert.deepEqual(rows[0].referencedByOpenPRs,['https://github.com/o/r/pull/8']);
});
test('pledges never become balances; one failed vault preserves other results', async () => {
  const get = async url => {
    if (url.endsWith('/api/v1/projects')) return {projects:[{id:'pledge',reward:{monthlyCapDisplay:'$2500'}},{id:'failed'},{id:'uncleared'}]};
    if (url.endsWith('projects.json')) return {projects:[{project_id:'pledge'},{project_id:'failed'}]};
    if (url.includes('/failed/')) throw new Error('HTTP 503');
    return {snapshots:[]};
  };
  const rows = await scanFunding(get);
  assert.equal(rows.length,2);
  assert.equal(rows.find(r=>r.id==='pledge').hasFreshPositiveBalance,false);
  assert.equal(rows.find(r=>r.id==='failed').error,'HTTP 503');
});
