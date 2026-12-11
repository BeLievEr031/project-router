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
| Credex theme (colors, font, grid background) | `web/src/styles/pr-credex/` |
| Credex home page | `web/src/features/pr-home/` |
| Credex About Us page (`/about-us`) | `web/src/features/pr-about/`, `web/src/routes/about-us.tsx` |
| Static brand files (logo) | `web/public/pr/` |
| Upstream sync helper | `scripts/pr-sync-upstream.sh` |

## Edits to upstream files
Keep these to one-line hooks marked `// CUSTOM`. List them with:

    grep -rn "// CUSTOM" --include=*.go --include=*.ts --include=*.tsx .

Current hooks:
- `router/main.go`: import + `projectrouter.Init(router)`
- `web/src/main.tsx`: import of `styles/pr-credex/theme.css`
- `web/src/routes/index.tsx`: `/` renders `CredexHome` instead of upstream `Home`
- `web/src/hooks/use-top-nav-links.ts`: the "About" nav link opens `/about-us`

## Branding
- Theme: `web/src/styles/pr-credex/theme.css` overrides upstream design tokens
  for the default preset. Change brand colors there.
- Name and logo: on startup, `projectrouter` sets System Name to "Credex" and
  Logo to `/pr/credex-logo.svg` only while they are still upstream's defaults.
  Change them any time in System Settings; your values are kept.
- Home page: `web/src/features/pr-home/`. If System Settings → home page
  content is set, upstream's home page renders that content instead.
- Navigation: on a fresh database, `projectrouter` saves upstream's default
  top navigation with Docs turned off. Re-enable it in System Settings →
  Header navigation if you ever want it back.
- Footer attribution ("© New API ... project contributors") must stay: NOTICE
  (AGPLv3 §7(b) additional terms) and upstream's AGENTS.md require it.
- Font: Instrument Sans (SIL OFL) as a free stand-in for PP Mori.

## Rules
- Never add columns to upstream tables; create a `pr_*` table linked by id instead.
- Keep upstream's new-api / QuantumNous attributions and license notices.
- AGPL-3.0: users of the hosted service must be able to get this modified source.

## Updating from upstream
    git tag --sort=-v:refname | head            # after: git fetch upstream --tags
    scripts/pr-sync-upstream.sh v1.0.0-rc.53
