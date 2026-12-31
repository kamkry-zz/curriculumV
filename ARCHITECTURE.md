# Architecture

Rules and commands: `AGENTS.md`.

## Source tree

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
