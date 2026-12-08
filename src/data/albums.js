export const albums = [
  {
    slug: "origin-story",
    title: "The Garden's origin story",
    folder: "book-start",
    first: 1,
    last: 328,
    skip: [],
  },
  {
    slug: "day-as-a-gardener",
    title: "A day as a Gardener",
    folder: "book-2016",
    first: 1,
    last: 365,
    skip: [73],
  },
  {
    slug: "oktoberfest",
    title: "A Garden Oktoberfest",
    folder: "beer-fest",
    first: 2,
    last: 22,
    skip: [],
  },
];

export function albumNumbers(album) {
  return Array.from({ length: album.last - album.first + 1 }, (_, index) => album.first + index).filter(
    (n) => !album.skip.includes(n),
  );
}

export function photoUrls(album, n) {
  const base = `/assets/gallery/${album.folder}/${n}`;
  return {
    thumbs: `${base}-s-xxs.webp 240w, ${base}-s-xs.webp 400w`,
    small: `${base}-s.webp`,
    medium: `${base}-l-m.webp`,
    large: `${base}-l.webp`,
  };
}
