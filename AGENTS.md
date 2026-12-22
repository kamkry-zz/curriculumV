# AGENTS.md

## Work tracking in GitHub Issues (HARD RULE)

GitHub Issues are the **source of truth** for what is planned, running and
finished in this repo. No AI session works without a tracked issue. Helper
(stdlib + `gh`): `GT="$HOME/gitRepos/repo-settings/tools/gh_track.py"`
(set it in the same command that uses it; "permission denied" means repo-settings needs a `git pull`);
protocol and stats reference: `~/gitRepos/repo-settings/docs/ISSUE-TRACKING.md`.

**Once per machine and developer (also Ewa):** make sure the helper exists
(`gh repo clone kamkry-zz/repo-settings ~/gitRepos/repo-settings` if missing), run `$GT doctor`, and when it
reports gaps run `$GT install` (hooks and shared subagent models; it also removes the old usage-recorder
status line and its files), then restart the session.

1. **Start:** `$GT status` (also lists UNTRACKED issues: `$GT adopt N --model … --effort …`);
   continue the matching issue or create one:
   `$GT open --title … --kind feature|fix|chore|experiment|task --model <id> --effort <level> [--repos other-repo,…]`
   (`--epic` for a parent, `--parent N` for a child = native GitHub sub-issue). Bot PRs (Renovate) are exempt.
   **Titles are `[type] [repo, repo…] text`** — the second bracket lists every repo the work touches
   (this repo first; `open` adds it, `--repos` adds more, `retitle N --repos a,b` fixes it later;
   `[all repos]` for work touching every repo). `adopt` and `audit` enforce it.
2. **Model / effort:** recorded at `open`; on every switch run
   `$GT model N --model <id> --effort <level> --reason "…"`.
3. **Delivery: local CI + direct commit to the default branch (HARD RULE).** Implement and deploy an
   issue's outcome by running the repo's gates locally (its `AGENTS.md` names them; wrap them in
   `$GT run N --label local-ci -- <command>`), then commit straight to `main`/`master` with `Refs #N` in
   the message, push, and `$GT link N --commit SHA`. Do not ask "PR or local": local is the default.
   Add `[skip ci]` only when the local run already did everything the push pipeline would (krysdom-api
   `tools.local_ci` does). Isolated or parallel work: `$GT branch N slug --prefix feat|fix|chore|exp --worktree`,
   then rebase on the default branch and land with `git push origin HEAD:<default>` (fast-forward only).
   **A PR is the absolute last resort:** only when the repo requires one (curriculumV, ha-blueprints and
   imx462-rpi-controller keep PR-only rulesets; in repo-settings only the owner may push to `main`), when the local gates cannot run, or when the user asks; record why with
   `$GT ref N --kind decision`. PR branches are `<kind>/<N>-slug` (the hook blocks pushes / `gh pr create`
   from other non-default branches); PR descriptions say `Refs #N` (CI check `issue-link`), or
   `Part of #N` when several PRs share one issue (it never auto-closes).
4. **Parallel work:** each extra session or worktree runs `$GT session N --branch <b> --role <what>`
   (adds the `parallel` label). Several sessions never share one branch.
5. **Milestones:** `$GT milestone N "…"` at plan agreed, first green tests (local CI),
   landed on the default branch (or PR opened), CI result, hand-off. It refreshes CI and delivery stats in the issue's summary table.
6. **CI:** local gates are the primary CI: wrap them in `$GT run N --label local-ci -- <command>`
   (records time and exit code). GitHub Actions runs are collected automatically per branch/PR.
7. **Artifacts:** every deliverable (Claude Design, Docs, Artifact, diagram, screenshot,
   report) goes in with `$GT artifact N --title … (--file PATH | --url URL) [--source-url URL]`;
   text and images are embedded, anything else is linked.
8. **References:** `$GT ref N --kind decision|incident|deploy|doc --text … [--url …]` for design
   decisions, `TROUBLESHOOTING` entries, deploy outcomes (ArgoCD sync/health).
9. **Link & close:** commits say `Refs #N` and are linked with `$GT link N --commit SHA`; a direct landing
   never auto-closes, so close the issue yourself (below). A PR is linked with `$GT link N --pr P`, and the
   `issue-close` workflow closes its issue on merge (epics never, openspec issues only once the change is archived). Finish with `$GT refresh N --final` then `$GT close N` — it refuses while a
   PR is open or the openspec change is unarchived.
10. **openspec** (if `openspec/` exists): one issue per change — `$GT open … --openspec <name>`
   *before* writing the proposal; `$GT adopt-openspec --model … --effort …` backfills active
   changes. Archive the change, land it (or merge the PR), then close the issue.
11. **Plain `gh` fallback** if the helper is missing: keep the same data by hand (model/effort
   table, CI stats, links) in one comment; never skip the issue. Weekly `digest`/`audit` (repo-settings workflow) flags stale
   issues, branches without an issue and openspec changes without one.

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

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, js-yaml, html2canvas + jsPDF
- **Backend:** FastAPI + Uvicorn (static file server only — serves `dist/`)
- **Container:** Multi-stage Docker (`node:26-alpine` → `python:3.15-slim`)
- **Deploy:** Helm chart → Kubernetes, ArgoCD GitOps, `cv.theit.cc`
- **CI:** GitHub Actions — Helm lint, tests, SonarQube, Trivy, Docker push, PR comment

## Architecture

```
src/
├── main.jsx          → React entry, renders <App />
├── index.css         → Tailwind import, colour variables, all component styles, export and print layouts
├── App.jsx           → Root: sky, toolbar with exports, CV, Footer, export overlay
├── test-setup.js     → Vitest setup (each module has a sibling `*.test.jsx`/`*.test.js`)
├── assets/           → Sky photograph, landscape and portrait crops (ESO/S. Brunier, CC BY 4.0)
├── components/
│   ├── CV.jsx        → CV document: hero, summary, jobs, education, skills, languages, interests
│   ├── Background.jsx→ Sky photo, DeepSpace, and a canvas with meteors, satellites and comets
│   ├── DeepSpace.jsx → WebGL space the page flies through on scroll, text scrim, object caption
│   ├── Portrait.jsx  → Profile photo that enlarges in a `<dialog>` on click
│   ├── PhotoGallery.jsx → Photo stack on a job and its modal (`<dialog>`) with the genie animation
│   └── Footer.jsx    → "This page": pipeline, copyable `docker run`, repo link, sky credit (`__IMAGE_TAG__`/`__REPO_URL__` build defines)
├── data/
│   ├── resume.yaml   → All CV content (parsed via js-yaml + Vite ?raw import)
│   ├── gallery/      → Job photos, referenced by `photos[].file` in resume.yaml
│   ├── me.webp       → Profile photo (imported as URL by Vite)
│   └── me-large.webp → The same crop at 1200 px, loaded when the photo is enlarged
└── utils/
    ├── deepSpace.glsl→ Shader: stars in depth, pulsar, planetary nebula, spiral galaxy, black hole
    ├── deepSpace.js  → WebGL setup, scroll position to camera, adaptive resolution
    ├── export.js     → exportPDF, exportPNG, exportJPEG using html2canvas + jsPDF
    ├── gallery.js    → Resolves `photos` entries to files; placeholders for `npm run dev`
    └── genie.js      → Strip geometry and drawing for the genie animation
```

## Key Patterns

### Data-Driven CV (`resume.yaml`)
The entire CV content lives in `src/data/resume.yaml`. Parsed in `App.jsx` via:
```js
import { load } from "js-yaml";
import raw from "./data/resume.yaml?raw";
const resume = load(raw);
```
Structure: `name`, `title`, `email`, `phone`, `location`, `website`, `github`, `linkedin`, `patents`, `summary`, `experience[]` (each with optional `photos[]`), `education[]`, `skills[]`, `languages[]`, `interests[]`. All fields optional — CV renders conditionally. The Docker build overwrites `phone` from the `PHONE_NUMBER` build-arg (CI repo variable) when set.

### Color System
CSS variables in `src/index.css`, taken from the sky photograph: `--night` (#07080b), `--starlight` (#f1ede6), `--body` (#c3bfc4), `--haze` (#a6a1b8, secondary text), `--core` (#e2b183, links and companies). Fonts: `--heading` (Space Grotesk), `--mono` (JetBrains Mono), body Inter. `#07080b` is repeated in `utils/export.js` for page backgrounds.

### Animations
- **Sky:** a CSS turn on the photo, a WebGL layer whose camera follows the scroll position (four objects, `STOPS` in deepSpace.js; the order must match the shader), and a 2D canvas for passing objects (`SCHEDULE` in Background.jsx). Loops stop in hidden tabs; everything dims on scroll so text stays readable. Without WebGL the photo and the 2D canvas remain. Slow devices get a lower resolution.
- **Genie:** the photo is painted to a canvas in strips while it flies between thumbnail and modal, then the real `<img>` takes over. Progress is a single number, so closing mid-opening just reverses it.
- **Portrait:** the Web Animations API moves the large photo (`me-large.webp`) from the small one (`me.webp`) to the middle and back; both files must have the same framing. Closing mid-opening reverses it.
- All respect `prefers-reduced-motion`: still sky that switches between the four objects, no genie, and the portrait opens and closes at once.

### Layout
`#cv-content` is a size container. Use `@container cv` queries and `cqi` units inside it, not `@media`/`vw`, so exports at A4 width look the same from phones and desktops.

### Export Pipeline
1. PNG/JPEG: html2canvas captures full CV element at 2x scale
2. PDF: Individual `[data-export-block]` elements captured separately → composed into A4 pages with content-aware page breaks (no mid-block slicing)
3. `onclone` strips filters, gradients and animations from the cloned DOM to avoid html2canvas crashes, and adds `.is-export` for the compact A4 layout
4. Dark background preserved in all exports (#07080b)
5. `data-export-block="keep-with-next"` keeps a heading on the same page as the block after it
6. `data-html2canvas-ignore` keeps screen-only elements (the sky, the galleries, the enlarged portrait) out of exports

### Export Blocks
Elements marked with `data-export-block` in CV.jsx are captured individually for PDF: header, summary, the Experience heading, each experience item, education, skills, languages, interests. Adding/removing sections requires updating these attributes.

## Quality Gates (pre-commit)

- **🧪 Test coverage is mandatory for all new code.** Every new component, function, or branch must have corresponding tests. Run `npm test` and `npm run test:coverage` before committing.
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

- **🏷️ Bump `imageTag`** in `helm/curriculum-v/values.yaml` whenever app code changes (`src/`, `Dockerfile`, `package.json`, `pyproject.toml`). The CI Docker push uses this tag.
- **✅ Tag bump NOT required** when only Helm/K8s configs change (`helm/`, `.github/`).
- **🔒 Every change must come via a PR** — no direct pushes to `main`. This public repo is an exception
  to the cross-repo local-CI + direct-commit default: its `main-protection` ruleset stays PR-only
  (decided 2026-12-12, kamkry-zz/krysdom-api#2342).
- The push to `main` (never the PR run) builds and pushes `ghcr.io/kamkry-zz/curriculumv:<imageTag>` (no `:latest`); ArgoCD syncs the chart, which pins that tag.
