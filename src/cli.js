#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { scanFunding, issueReport } from './scout.js';

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: node src/cli.js [--json] [--repo owner/repo]\nOptional GitHub inspection requires authenticated gh CLI (or GH_BIN). Read-only.');
    return;
  }
  let repo;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--json') continue;
    if (args[i] === '--repo' && /^[\w.-]+\/[\w.-]+$/.test(args[i+1] ?? '')) repo = args[++i];
    else throw new Error(`Unknown or invalid argument: ${args[i]}`);
  }
  const report = { generatedAt: new Date().toISOString(), notice: 'Slop API reported balances, not independently verified on-chain. Advertised caps and balances do not guarantee payments or eligibility.', projects: await scanFunding() };
  if (repo) {
    const read = endpoint => JSON.parse(execFileSync(process.env.GH_BIN || 'gh', ['api', '--paginate', '--slurp', endpoint], { encoding: 'utf8', timeout: 60000, maxBuffer: 32 * 1024 * 1024 })).flat();
    const base = `repos/${repo}`;
    report.github = { repository: repo, issues: issueReport(read(`${base}/issues?state=open&per_page=100`), read(`${base}/pulls?state=open&per_page=100`), repo) };
  }
  if (args.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`${report.notice}\nAs of ${report.generatedAt}\n`);
    for (const p of report.projects) {
      console.log(`${p.id}: advertised ${p.advertisedMonthlyCap ?? 'unknown'}/month; payment mode ${p.paymentMode ?? 'unknown'}`);
      for (const v of p.vaults) console.log(`  ${v.amount} asset ${v.assetAddress} on ${v.network} (${v.fresh ? 'fresh' : 'STALE/unknown time'}; observed ${v.observedAt}; block ${v.blockTime})`);
      if (!p.vaults.length) console.log(`  ${p.error ? `UNAVAILABLE: ${p.error}` : 'No vault snapshots; funding unknown'}`);
      console.log(`  ${p.url}`);
    }
    for (const i of report.github?.issues ?? []) console.log(`\n#${i.number} ${i.title}\n  ${i.url}\n  Assigned: ${i.assignees.join(', ') || 'none'}; explicit open PR references: ${i.referencedByOpenPRs.join(', ') || 'none detected'}\n  ${i.overlapNotice}`);
  }
  if (report.projects.some(p => p.error)) process.exitCode = 2;
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
