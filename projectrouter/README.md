# project-router customizations

This repo is new-api (https://github.com/QuantumNous/new-api, AGPL-3.0) plus our own features.

## Where our code lives
| What | Where |
|---|---|
| Backend features | `projectrouter/` (Go package, entry point `Init`) |
| Database tables | prefix `pr_` (e.g. `pr_announcements`) |
| API routes | `/api/pr/...` |
| Frontend features | `web/src/features/pr-*/` |
| Frontend pages | `web/src/routes/_authenticated/pr/` |
| Upstream sync helper | `scripts/pr-sync-upstream.sh` |

## Edits to upstream files
Keep these to one-line hooks marked `// CUSTOM`. List them with:

    grep -rn "// CUSTOM" --include=*.go --include=*.ts --include=*.tsx .

Current hooks: `router/main.go` (import + `projectrouter.Init(router)`).

## Rules
- Never add columns to upstream tables; create a `pr_*` table linked by id instead.
- Keep upstream's new-api / QuantumNous attributions and license notices.
- AGPL-3.0: users of the hosted service must be able to get this modified source.

## Updating from upstream
    git tag --sort=-v:refname | head            # after: git fetch upstream --tags
    scripts/pr-sync-upstream.sh v1.0.0-rc.53
