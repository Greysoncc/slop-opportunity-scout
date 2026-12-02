export function units(raw, decimals) {
  if (!/^\d+$/.test(String(raw)) || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error('Invalid asset amount');
  const s = BigInt(raw).toString().padStart(decimals + 1, '0');
  return decimals ? `${s.slice(0, -decimals)}.${s.slice(-decimals)}`.replace(/\.?0+$/, '') : s;
}

export function vaultReport(vault, now = Date.now()) {
  if (!Array.isArray(vault.snapshots)) throw new Error('Invalid vault response');
  return vault.snapshots.map(s => {
    const time = Date.parse(s.observedAt);
    const ttl = vault.staleAfterMs;
    const fresh = Number.isFinite(time) && Number.isFinite(ttl) && ttl > 0 && now >= time && now - time <= ttl;
    return { network: s.network, assetAddress: s.assetAddress, amount: units(s.freeBalance, s.assetDecimals),
      positive: BigInt(s.freeBalance) > 0n, fresh, observedAt: s.observedAt, blockTime: s.blockTime };
  });
}

// Conservative signal only: explicit closing references in PR bodies.
export function closingIssues(body, repo) {
  const found = new Set();
  const re = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+(?:(https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/issues\/)|(\b[\w.-]+\/[\w.-]+)#|(#))(\d+)\b/gi;
  for (const match of (body ?? '').matchAll(re)) {
    const target = match[2] ?? match[3] ?? repo;
    if (target.toLowerCase() === repo.toLowerCase()) found.add(Number(match[5]));
  }
  return [...found];
}

export function issueReport(issues, pulls, repo) {
  return issues.filter(i => !i.pull_request).map(i => ({
    number: i.number, title: i.title, url: i.html_url,
    assignees: (i.assignees ?? []).map(a => a.login),
    referencedByOpenPRs: pulls.filter(p => closingIssues(p.body, repo).includes(i.number)).map(p => p.html_url),
    overlapNotice: 'No detected reference does not mean unclaimed; check discussions and other PRs.'
  }));
}

export async function getJSON(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.json();
}

export async function scanFunding(get = getJSON) {
  const [registry, cleared] = await Promise.all([get('https://slop.cash/api/v1/projects'), get('https://slop.cash/.well-known/slop/projects.json')]);
  if (!Array.isArray(registry.projects) || !Array.isArray(cleared.projects)) throw new Error('Invalid project registry');
  const ids = new Set(cleared.projects.map(p => p.project_id));
  const reports = [];
  for (const p of registry.projects.filter(p => ids.has(p.id))) {
    const row = { id: p.id, name: p.name, status: p.status, url: `https://slop.cash/projects/${encodeURIComponent(p.id)}/`,
      repositories: (p.repositories ?? []).map(r => r.id), advertisedMonthlyCap: p.reward?.monthlyCapDisplay,
      paymentMode: p.reward?.paymentMode, fundingState: p.reward?.fundingState };
    try { row.vaults = vaultReport(await get(`https://slop.cash/api/v1/payments/projects/${encodeURIComponent(p.id)}/vault`)); }
    catch (e) { row.error = e.message; row.vaults = []; }
    row.hasFreshPositiveBalance = row.vaults.some(v => v.fresh && v.positive);
    reports.push(row);
  }
  return reports.sort((a,b) => Number(b.hasFreshPositiveBalance) - Number(a.hasFreshPositiveBalance) || a.id.localeCompare(b.id));
}
