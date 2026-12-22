const files = import.meta.glob("../data/gallery/**/*.{avif,jpeg,jpg,png,webp}", {
  eager: true,
  import: "default",
  query: "?url",
});

const MAX_PHOTOS = 3;

/**
 * Photos of one career step, from its `photos` list in resume.yaml. Entries
 * whose file is missing are dropped, so a typo never ships a broken image.
 */
export function resolvePhotos(experience, available = files) {
  return (experience.photos ?? [])
    .map(({ file, alt, caption }) => ({
      src: available[`../data/gallery/${file}`],
      alt: alt ?? caption ?? "",
      caption,
    }))
    .filter((photo) => photo.src)
    .slice(0, MAX_PHOTOS);
}

/** Stand-ins for `npm run dev`, so the gallery can be tried without photos. */
export function placeholderPhotos(company) {
  return ["#6b4a35", "#4d4763", "#3b5560"].map((color, i) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#15161d"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><circle cx="${300 + i * 300}" cy="330" r="150" fill="#f1ede6" opacity=".18"/><path d="M0 800 420 420 700 660 880 520 1200 800z" fill="#07080b" opacity=".45"/></svg>`;
    return {
      src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
      alt: `Placeholder photo ${i + 1}`,
      caption: `Placeholder ${i + 1} for ${company}, shown only in npm run dev`,
    };
  });
}
