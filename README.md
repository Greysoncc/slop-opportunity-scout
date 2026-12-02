# Slop Opportunity Scout

A small, dependency-free, read-only CLI for contributors deciding where to spend their time. It compares Slop's advertised monthly rewards with its reported vault snapshots and optionally checks open GitHub issues for explicit references from open pull requests.

**This is an independent utility, not an official Slop product. It does not earn points, promise income, submit work, connect a wallet, or move money.**

## Run

Install Node.js 22 or later, clone this repository, then:

```sh
node src/cli.js
node src/cli.js --json > report.json
node src/cli.js --repo drew-dot-com/charter
npm test
```

The optional `--repo` check requires the GitHub CLI (`gh`) on PATH and its normal authentication. Set `GH_BIN` to an alternative executable path if needed. The tool never reads or prints credentials. All network operations are reads. No npm dependencies or installation step are required.

## How to read the report

- Advertised monthly caps are shown separately from balances. A pledge is not evidence of deposited funds.
- Vault amounts retain integer precision and show the asset address and network. Different assets are not added together or ranked as equivalent dollars.
- Projects with at least one fresh, positive reported balance appear first; remaining projects sort alphabetically. This is a triage aid, not a payout ranking.
- Freshness uses the API's `observedAt` and `staleAfterMs` against your computer clock. Block time is also shown. A fresh API observation does not prove the underlying chain state is fresh.
- Missing snapshots mean unknown funding, not a verified zero balance. Failed vault requests remain visible; other results are preserved.
- Open PR bodies are checked for explicit closing references such as `Fixes #4`, `Closes owner/repo#4`, and `Resolves https://github.com/owner/repo/issues/4`. Assigned issues are marked. Draft PRs are included.
- No detected reference does **not** mean an issue is available. This deliberately conservative check misses implicit duplicates, comments, manually linked development items, and multi-issue shorthand. Quoted closing references may produce false positives. Read the linked PRs and discussions before working.

## Sources and limitations

The scanner reads these public endpoints:

- `https://slop.cash/api/v1/projects`
- `https://slop.cash/.well-known/slop/projects.json` (the published project allowlist)
- `https://slop.cash/api/v1/payments/projects/{id}/vault`
- Optional GitHub REST issue and pull-request endpoints, using `gh api --paginate`.

Reported balances are supplied by Slop, **not independently verified on-chain**. Even funded vaults do not guarantee eligibility, active payouts, acceptance, or any particular contributor's share. Payment-mode metadata is shown without interpreting it as proof of payout availability. Read each project's current rules. Endpoint schemas may change.

Exit codes: `0` successful report, `1` fatal request/argument/GitHub error, `2` partial report with one or more unavailable vaults. JSON mode is suitable for saving snapshots or building another interface. The report does not execute instructions found in API or GitHub text.

## Development

Tests use fixtures and do not access the network. They cover exact amount formatting, stale timestamps, repository-scoped closing references, issue filtering, and partial API failures. A live invocation is a separate smoke check.

Created with assistance from OpenAI Codex.
