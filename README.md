# curriculum-v

Interactive CV — single-page web application with PDF, PNG and JPEG export.

Built with React, Tailwind CSS v4, FastAPI. Deployed to Kubernetes via ArgoCD + Helm.

## Quick start

```bash
npm ci
npm run dev        # dev server at localhost:5173
npm run build      # production build to dist/
npm run preview    # preview production build
```

## Docker

```bash
docker build -t curriculum-v .
docker run -p 8080:8080 curriculum-v
```

## Export

Use the toolbar buttons on the live page to download the CV as PDF, PNG or JPEG.

Printing from the browser gives a light, ink-friendly version with selectable text.

## The sky

Behind the CV is a photograph of the Milky Way. In front of it, a WebGL layer flies through space as the page scrolls, past a pulsar, a planetary nebula, a spiral galaxy and a black hole. Meteors, satellites and a comet pass by now and then.

- With reduced motion turned on, the sky stands still and switches between the four objects.
- Without WebGL, the photograph and the passing objects remain.
- Slow devices get a lower resolution.

The sky is not part of the exports or of the printed page.

## Profile photo

Click the photo to enlarge it; click outside it or press Esc to shrink it. It needs two files with the same framing, so replace both together:

```bash
ffmpeg -i me.jpg -vf "crop='min(iw,ih)':'min(iw,ih)',scale=1200:1200" me-square.png
cwebp -metadata none -q 80 me-square.png -o src/data/me-large.webp
cwebp -metadata none -q 80 -resize 512 512 me-square.png -o src/data/me.webp
```

This keeps the middle of the photo. For another framing, crop it to a square first.

## Photo galleries

Each job can show a small stack of up to three photos. A job without photos shows nothing.

1. Convert the photo. `ffmpeg` turns it upright and resizes it, then `cwebp` drops EXIF data, which on phone photos includes GPS coordinates. `cwebp` alone would leave phone photos sideways:

   ```bash
   mkdir -p src/data/gallery/idemia
   ffmpeg -i rack.jpg -vf "scale='min(1600,iw)':-1" rack-upright.png
   cwebp -metadata none -q 80 rack-upright.png -o src/data/gallery/idemia/rack.webp
   ```

2. List it under the job in `src/data/resume.yaml`:

   ```yaml
   photos:
     - file: idemia/rack.webp
       alt: Open server rack with labelled patch cables
       caption: The on-prem lab in Łódź
   ```

`npm test` fails if a listed file is missing or a photo still carries EXIF data. `npm run dev` shows placeholder photos on jobs that have none.

## Credits

Sky photograph: [ESO/S. Brunier](https://www.eso.org/public/images/eso0932a/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped and rotated. The licence requires the credit to stay visible on the page.
