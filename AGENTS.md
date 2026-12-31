# AGENTS.md

## Work tracking in GitHub Issues (HARD RULE)

GitHub Issues are the **source of truth** for planned, running and finished work: no AI session works without
a tracked issue (bot PRs, e.g. Renovate, are exempt). `GT="$HOME/gitRepos/repo-settings/tools/gh_track.py"`,
set in the same command that uses it ("permission denied": `git pull` repo-settings). Details:
`~/gitRepos/repo-settings/docs/ISSUE-TRACKING.md`. New machine or developer (also Ewa): clone
`kamkry-zz/repo-settings` there, run `$GT doctor`, then `$GT install` if it reports gaps, and restart.

- **Start:** `$GT status`; continue the matching issue, adopt an UNTRACKED one
  (`$GT adopt N --model <id> --effort <level>`), or
  `$GT open --title … --kind feature|fix|chore|experiment|task --model <id> --effort <level> [--repos a,b]`
  (`--epic`, `--parent N`). Titles: `[type] [repo, repo…] text`, every repo the work touches, this one first,
  or `[all repos]` (`$GT retitle N --repos a,b` fixes it).
- **On every model/effort switch:** `$GT model N --model <id> --effort <level> --reason "…"`.
- **Delivery (HARD RULE), don't ask "PR or local":** run the repo's local gates (named in its `AGENTS.md`) as
  `$GT run N --label local-ci -- <command>`, commit to the default branch with `Refs #N`, push,
  `$GT link N --commit SHA`. `[skip ci]` only if the local run did everything the push pipeline would.
  Isolated or parallel work: `$GT branch N slug --prefix feat|fix|chore|exp --worktree`, rebase, then
  `git push origin HEAD:<default>` (fast-forward only).
- **A PR is the absolute last resort:** only if the repo requires it (curriculumV, ha-blueprints,
  imx462-rpi-controller; repo-settings for non-owners), the local gates cannot run, or the user asks; record
  why (`$GT ref N --kind decision`). Branch `<kind>/<N>-slug`, `Refs #N` in the description (`Part of #N` if
  several PRs share the issue), `$GT link N --pr P`.
- **Parallel sessions:** each extra session or worktree runs `$GT session N --branch <b> --role <what>`;
  sessions never share a branch.
- **Record:** `$GT milestone N "…"` (plan agreed, tests green, landed or PR opened, CI result, hand-off);
  every deliverable (design, doc, diagram, screenshot, report):
  `$GT artifact N --title … (--file PATH | --url URL)`; decisions, incidents, deploy outcomes:
  `$GT ref N --kind decision|incident|deploy|doc --text …`.
- **openspec repos:** one issue per change, `$GT open … --openspec <name>` before writing the proposal
  (`$GT adopt-openspec --model … --effort …` backfills); archive the change before closing.
- **Finish:** `$GT refresh N --final`, then `$GT close N` (a direct commit never closes it; a merged PR does,
  except epics and unarchived openspec changes).
- **No helper:** keep model/effort, CI results and links by hand in one comment with `gh`; never skip the issue.

## Subagent models

Subagents default to Sonnet (`CLAUDE_CODE_SUBAGENT_MODEL`), Explore to Haiku.
When delegating design trade-offs, open-ended incident or hardware debugging,
changes that risk data loss or lockout, or code review, pass the model `opus`
and effort `high` explicitly. Everything else uses the defaults (no model, no
effort), including scoped checks of one service or diff and rollout checks;
retry on `opus` only if the default model gets stuck. Name models by alias
(`opus`, `sonnet`, `haiku`), not by version, so new releases apply by themselves.
`gh_track install` sets the defaults on every developer machine; `doctor`
checks them and that Claude Code is new enough for the current models.

## Project Overview

**curriculumV** — a single-page DevOps resume over a photographic Milky Way with a WebGL flight through deep space on scroll, an enlargeable portrait, per-job photo galleries, and multi-format export (PDF/PNG/JPEG). Served via FastAPI in Docker, deployed on Kubernetes behind Gateway API HTTPRoute.

## Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server (HMR, port 5173) |
| `npm run build` | Production build → `dist/` |
| `npm run lint` | Oxlint (0 warnings required) |
| `npm test` / `npm run test:coverage` | Vitest (jsdom) / with v8 coverage |
| `npm run preview` | Preview production build |
| `uvicorn app:app --port 8080` | Backend static server for `dist/` (run `npm run build` first; the container uses port 8080) |
| `python3 -m pytest tests/` | Backend tests (`tests/test_app.py`; dependencies: the `dev` extra in `pyproject.toml`) |

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, js-yaml, html2canvas + jsPDF
- **Backend:** FastAPI + Uvicorn (static file server only — serves `dist/`)
- **Container:** Multi-stage Docker (`node:26-alpine` → `python:3.15-slim`)
- **Deploy:** Helm chart → Kubernetes, ArgoCD GitOps, `cv.theit.cc`
- **CI:** GitHub Actions — Helm lint, tests, SonarQube, Trivy, Docker push, PR comment

## Architecture

Before editing components, the sky, animations, layout or export, read `ARCHITECTURE.md` (file tree and
key patterns). Rules that apply to any such edit:

- All CV content lives in `src/data/resume.yaml`; all fields are optional.
- Inside `#cv-content` use `@container cv` queries and `cqi` units, not `@media`/`vw`, so exports at A4 width
  look the same from phones and desktops.
- Adding or removing CV sections requires updating the `data-export-block` attributes in `CV.jsx`; screen-only
  elements carry `data-html2canvas-ignore`.
- The order of `STOPS` in `utils/deepSpace.js` must match the shader; `#07080b` is repeated in `utils/export.js`.
- All animations respect `prefers-reduced-motion`.

## Quality Gates (pre-commit)

- **🧪 Test coverage is mandatory for all new code.** Every new component, function, or branch must have corresponding tests. Run `npm test` and `npm run test:coverage` before committing; for `app.py` also `python3 -m pytest tests/`.
- **🔍 SonarQube issues must be checked and fixed before commit.** Use the `sonarqube-mcp` tools to inspect `new_code` issues on the PR branch. No unresolved SQ issues (bugs, vulnerabilities, code smells) should remain.
- **✅ `npm run lint` must pass with 0 warnings.**

## Conventions

- **Colors/effects** are plain hex/rgba in `index.css` classes, not Tailwind color utilities: html2canvas cannot parse `oklch()` or `color-mix()`
- **No emojis as icons** — use SVG or CSS shapes
- **Font:** Space Grotesk (headings), Inter (body), JetBrains Mono (data/contact)
- **Touch targets** ≥44pt, `prefers-reduced-motion` respected
- **Print:** the `@media print` block in `index.css` switches to a light palette, hides the sky, toolbar, galleries and footer, and uses a compact full-width layout

## CI/CD

Workflow: `.github/workflows/ci.yml` (triggers: `pull_request` to `main`, `push` to `main` except Markdown-only pushes) calls reusable `app-ci.yml`: lint-helm → test → sonarqube → trivy FS → aggregate PR comment; on a push to `main` only: docker build/push → Trivy image scan. PRs never push an image (public repo hardening, krysdom-api#2342), so the image appears a minute or two after merge and the pod may retry the pull once. All actions are pinned by commit SHA (Renovate keeps the digests current). ArgoCD auto-syncs the Helm chart from the repo (`helm/curriculum-v/argocd/`).

## Versioning & PR Rules

- **🏷️ Bump `imageTag`** in `helm/curriculum-v/values.yaml` whenever app code changes (`src/`, `app.py`, `index.html`, `vite.config.js`, `Dockerfile`, `package.json`, `package-lock.json`, `pyproject.toml`). The CI Docker push uses this tag.
- **✅ Tag bump NOT required** when only Helm/K8s configs change (`helm/`, `.github/`).
- **🔒 Every change must come via a PR** — no direct pushes to `main`. This public repo is an exception
  to the cross-repo local-CI + direct-commit default: its `main-protection` ruleset stays PR-only
  (decided 2026-12-12, kamkry-zz/krysdom-api#2342).
- The push to `main` (never the PR run) builds and pushes `ghcr.io/kamkry-zz/curriculumv:<imageTag>` (no `:latest`); ArgoCD syncs the chart, which pins that tag.
