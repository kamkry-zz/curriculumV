import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { load } from "js-yaml";
import { placeholderPhotos, resolvePhotos } from "./gallery";

const GALLERY_DIR = "src/data/gallery";
const url = (file) => `../data/gallery/${file}`;

describe("resolvePhotos", () => {
  const available = Object.fromEntries(
    ["a/1.webp", "a/2.webp", "a/3.webp", "a/4.webp"].map((f) => [url(f), `/${f}`]),
  );

  it("returns nothing for a job without photos", () => {
    expect(resolvePhotos({})).toEqual([]);
  });

  it("resolves files and falls back to the caption as alt text", () => {
    const photos = [
      { file: "a/1.webp", alt: "Server rack", caption: "The rack" },
      { file: "a/2.webp", caption: "The team" },
      { file: "a/3.webp" },
    ];
    expect(resolvePhotos({ photos }, available)).toEqual([
      { src: "/a/1.webp", alt: "Server rack", caption: "The rack" },
      { src: "/a/2.webp", alt: "The team", caption: "The team" },
      { src: "/a/3.webp", alt: "", caption: undefined },
    ]);
  });

  it("drops missing files and keeps at most three", () => {
    const photos = ["a/nope.webp", "a/1.webp", "a/2.webp", "a/3.webp", "a/4.webp"].map(
      (file) => ({ file }),
    );
    expect(resolvePhotos({ photos }, available).map((p) => p.src)).toEqual([
      "/a/1.webp",
      "/a/2.webp",
      "/a/3.webp",
    ]);
  });
});

describe("placeholderPhotos", () => {
  it("makes three distinct, clearly labelled images", () => {
    const photos = placeholderPhotos("Acme");
    expect(new Set(photos.map((p) => p.src)).size).toBe(3);
    expect(photos[0].caption).toContain("Placeholder 1 for Acme");
  });
});

describe("published photos", () => {
  const files = readdirSync(GALLERY_DIR, { recursive: true })
    .map(String)
    .filter((f) => /\.(avif|jpe?g|png|webp)$/i.test(f));

  it("every photo named in resume.yaml exists", () => {
    const resume = load(readFileSync("src/data/resume.yaml", "utf8"));
    const named = resume.experience.flatMap((job) =>
      (job.photos ?? []).map((photo) => photo.file),
    );
    expect(named.filter((file) => !files.includes(file))).toEqual([]);
  });

  // Phone photos carry GPS coordinates in EXIF, and this repo is public.
  it("no photo carries EXIF metadata", () => {
    const tagged = files.filter((file) => {
      const bytes = readFileSync(join(GALLERY_DIR, file)).toString("latin1");
      return /Exif\0\0|EXIF|eXIf/.test(bytes);
    });
    expect(tagged).toEqual([]);
  });
});
