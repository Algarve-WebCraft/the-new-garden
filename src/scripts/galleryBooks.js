"use strict";

import { navigate } from "astro:transitions/client";
import { albums, albumNumbers, photoUrls } from "../data/albums.js";
import { openPhotoViewer } from "./photoViewer.js";

const POUR_COUNT = 18;
const EMPTY_CHECK = 24;
const POUR_WAIT = 600;
const THUMB_SIZES = "(width > 56rem) 12rem, 7.5rem";
const BOOK_FACES = ".gallery-book__shadow, .gallery-book__body > span, .gallery-book__count";
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopQuery = window.matchMedia("(width > 56rem)");
const preloads = new Map();

let gsap;
let gallery = null;

document.addEventListener("astro:page-load", () => {
  gallery?.observer?.disconnect();
  gallery = null;

  const table = document.querySelector(".gallery-table-container");
  const panel = document.querySelector(".album-container");
  if (!table || !panel) return;

  gallery = {
    table,
    panel,
    book: panel.querySelector(".album__book"),
    heading: panel.querySelector(".album__heading"),
    count: panel.querySelector(".album__count"),
    grid: panel.querySelector(".album__grid"),
    empty: panel.querySelector(".album__empty"),
    bookButtons: [...table.querySelectorAll(".gallery-book")],
    openSlug: null,
    pushed: false,
    busy: false,
    observer: null,
    tableTimeline: null,
  };

  table.addEventListener("click", (event) => {
    const button = event.target.closest(".gallery-book");
    if (button) openAlbum(button.dataset.album);
  });

  ["pointerover", "focusin", "pointerdown"].forEach((type) => {
    table.addEventListener(type, (event) => {
      const button = event.target.closest(".gallery-book");
      if (button) preloadAlbum(button.dataset.album);
    });
  });

  panel.querySelector(".album__close").addEventListener("click", requestClose);

  gallery.grid.addEventListener("click", (event) => {
    const tile = event.target.closest(".album__tile");
    if (!tile) return;

    const visibleTiles = [...gallery.grid.querySelectorAll("li:not([hidden]) .album__tile")];
    openPhotoViewer(viewerItems(visibleTiles), visibleTiles.indexOf(tile), tile);
  });

  const slug = decodeURIComponent(location.hash.slice(1));
  if (findAlbum(slug)) openAlbum(slug, { animate: false, push: false });
});

window.addEventListener("popstate", async () => {
  if (!gallery) return;

  const slug = decodeURIComponent(location.hash.slice(1));
  if (gallery.openSlug && slug !== gallery.openSlug) {
    gallery.pushed = false;
    await closeAlbum();
    if (findAlbum(slug)) openAlbum(slug, { push: false });
  } else if (!gallery.openSlug && findAlbum(slug)) {
    openAlbum(slug, { push: false });
  }
});

document.addEventListener("astro:before-swap", () => {
  gallery?.observer?.disconnect();
  gallery = null;
});

function findAlbum(slug) {
  return albums.find((album) => album.slug === slug);
}

async function loadGsap() {
  if (!gsap) ({ gsap } = await import("gsap"));
  return gsap;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function preloadAlbum(slug) {
  if (preloads.has(slug)) return;

  const album = findAlbum(slug);
  const images = albumNumbers(album)
    .slice(0, POUR_COUNT)
    .map((n) => {
      const image = new Image();
      image.sizes = THUMB_SIZES;
      image.srcset = photoUrls(album, n).thumbs;
      return image.decode();
    });
  preloads.set(slug, Promise.allSettled(images));
}

function setBooksDisabled(disabled) {
  gallery.bookButtons.forEach((button) => {
    button.disabled = disabled;
  });
}

function viewerItems(tiles) {
  const album = findAlbum(gallery.openSlug);

  return tiles.map((tile) => {
    const urls = photoUrls(album, Number(tile.dataset.n));
    const thumb = tile.querySelector("img");
    return {
      src: urls.medium,
      srcset: `${urls.small} 600w, ${urls.medium} 800w, ${urls.large} 1300w`,
      alt: thumb.alt,
      width: thumb.naturalWidth,
      height: thumb.naturalHeight,
    };
  });
}

function showEmpty() {
  gallery.grid.hidden = true;
  gallery.empty.hidden = false;
}

function buildTiles(album) {
  const numbers = albumNumbers(album);
  const count = numbers.length;
  const checkCount = Math.min(EMPTY_CHECK, count);
  let earlyFailures = 0;

  gallery.observer?.disconnect();
  gallery.observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const image = entry.target.querySelector("img");
        image.srcset = image.dataset.srcset;
        gallery.observer.unobserve(entry.target);
      });
    },
    { rootMargin: "400px" },
  );

  gallery.grid.hidden = false;
  gallery.empty.hidden = true;

  const items = numbers.map((n, index) => {
    const item = document.createElement("li");
    const tile = document.createElement("button");
    const image = document.createElement("img");

    tile.type = "button";
    tile.className = "album__tile";
    tile.dataset.n = n;
    tile.setAttribute("aria-label", `Open photo ${index + 1} of ${count}`);

    image.alt = `${album.title}, photo ${index + 1}`;
    image.decoding = "async";
    image.sizes = THUMB_SIZES;
    image.dataset.srcset = photoUrls(album, n).thumbs;

    image.addEventListener("load", () => tile.classList.add("is-loaded"), { once: true });
    image.addEventListener(
      "error",
      () => {
        item.hidden = true;
        if (index < checkCount && ++earlyFailures === checkCount) showEmpty();
      },
      { once: true },
    );

    tile.append(image);
    item.append(tile);

    if (index < POUR_COUNT) {
      image.srcset = image.dataset.srcset;
    } else {
      gallery.observer.observe(item);
    }

    return item;
  });

  gallery.grid.replaceChildren(...items);
}

async function openAlbum(slug, { animate = true, push = true } = {}) {
  const album = findAlbum(slug);
  if (!album || gallery.busy || gallery.openSlug) return;

  const shouldAnimate = animate && !reducedMotionQuery.matches;
  const bookButton = gallery.bookButtons.find((button) => button.dataset.album === slug);

  gallery.busy = true;
  setBooksDisabled(true);
  preloadAlbum(slug);

  if (shouldAnimate) {
    await loadGsap();
    gallery.tableTimeline = tableOutTimeline(bookButton);
    await gallery.tableTimeline;
  }

  const fromRect = bookButton.getBoundingClientRect();
  const scrollBefore = window.scrollY;

  gallery.book.dataset.variant = bookButton.dataset.variant;
  gallery.heading.textContent = album.title;
  gallery.count.textContent = `${albumNumbers(album).length} photos`;
  buildTiles(album);

  gallery.table.hidden = true;
  gallery.panel.hidden = false;
  gallery.openSlug = slug;

  if (push) {
    navigate(`#${slug}`);
    gallery.pushed = true;
  }

  const panelTop = gallery.panel.getBoundingClientRect().top;
  if (panelTop < 0 || panelTop > window.innerHeight * 0.6)
    gallery.panel.scrollIntoView({ block: "start", behavior: "instant" });
  gallery.heading.focus({ preventScroll: true });

  if (shouldAnimate) {
    await Promise.race([preloads.get(slug), wait(POUR_WAIT)]);
    await panelInTimeline(fromRect, scrollBefore - window.scrollY);
  }

  gallery.busy = false;
}

function tableOutTimeline(bookButton) {
  const blocks = [...gallery.table.querySelectorAll(".gallery-book-block")];
  const chosenBlock = bookButton.closest(".gallery-book-block");
  const chosenIndex = blocks.indexOf(chosenBlock);
  const cover = bookButton.querySelector(".gallery-book__cover");
  const thickness = parseFloat(getComputedStyle(chosenBlock).getPropertyValue("--thickness"));
  const timeline = gsap.timeline();

  blocks.forEach((block, index) => {
    if (block === chosenBlock) return;
    const side = index < chosenIndex ? -1 : 1;
    timeline
      .to(block, { x: side * 320, y: 640, rotation: side * 28, duration: 0.6, ease: "power2.in" }, 0)
      .to(block.querySelectorAll(BOOK_FACES), { opacity: 0, duration: 0.3, ease: "none" }, 0.3);
  });

  timeline
    .set(gallery.table, { transition: "none" }, 0)
    .set(cover, { transition: "none", z: thickness, transformOrigin: "0% 50%" }, 0)
    .to(cover, { rotationY: -160, duration: 0.7, ease: "power2.inOut" }, 0.25)
    .to(gallery.table, { opacity: 0, duration: 0.35 }, 0.75);

  return timeline;
}

function bookOrigin() {
  const rect = gallery.book.getBoundingClientRect();
  return desktopQuery.matches
    ? { x: rect.right, y: rect.top + rect.height / 2 }
    : { x: rect.left + rect.width / 2, y: rect.bottom };
}

function pourTiles() {
  return [...gallery.grid.children]
    .slice(0, POUR_COUNT)
    .filter((item) => !item.hidden)
    .map((item) => item.querySelector(".album__tile"))
    .filter((tile) => {
      const image = tile.querySelector("img");
      return image.complete && image.naturalWidth > 0;
    });
}

function panelInTimeline(fromRect, scrollShift) {
  const toRect = gallery.book.getBoundingClientRect();
  const timeline = gsap.timeline({
    onComplete: () => gsap.set([gallery.book, ...gallery.grid.querySelectorAll(".album__tile")], { clearProps: "all" }),
  });

  timeline.from(gallery.book, {
    x: fromRect.left - toRect.left,
    y: fromRect.top + scrollShift - toRect.top,
    scaleX: fromRect.width / toRect.width,
    scaleY: fromRect.height / toRect.height,
    transformOrigin: "0 0",
    duration: 0.6,
    ease: "power3.inOut",
  });

  const origin = bookOrigin();
  const poured = pourTiles();

  poured.forEach((tile, index) => {
    const rect = tile.getBoundingClientRect();
    timeline.from(
      tile,
      {
        x: origin.x - (rect.left + rect.width / 2),
        y: origin.y - (rect.top + rect.height / 2),
        rotation: gsap.utils.random(-25, 25),
        scale: 0.35,
        opacity: 0,
        duration: 0.7,
        ease: "power3.out",
      },
      0.45 + index * 0.03,
    );
  });

  const rest = [...gallery.grid.querySelectorAll(".album__tile")].slice(POUR_COUNT, POUR_COUNT + 60);
  if (rest.length) timeline.from(rest, { opacity: 0, duration: 0.5 }, 0.8);

  return timeline;
}

function requestClose() {
  if (!gallery || gallery.busy || !gallery.openSlug) return;

  if (gallery.pushed) {
    history.back();
    return;
  }

  history.replaceState(history.state, "", location.pathname + location.search);
  closeAlbum();
}

async function closeAlbum() {
  if (gallery.busy) return;

  const slug = gallery.openSlug;
  const bookButton = gallery.bookButtons.find((button) => button.dataset.album === slug);
  const shouldAnimate = !reducedMotionQuery.matches && gallery.tableTimeline;

  gallery.busy = true;
  gallery.pushed = false;

  if (shouldAnimate) {
    const origin = bookOrigin();
    const flying = pourTiles().filter((tile) => {
      const rect = tile.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });

    await gsap
      .timeline()
      .to(flying, {
        x: (index, tile) => {
          const rect = tile.getBoundingClientRect();
          return origin.x - (rect.left + rect.width / 2);
        },
        y: (index, tile) => {
          const rect = tile.getBoundingClientRect();
          return origin.y - (rect.top + rect.height / 2);
        },
        rotation: () => gsap.utils.random(-25, 25),
        scale: 0.3,
        opacity: 0,
        duration: 0.45,
        stagger: 0.02,
        ease: "power2.in",
      })
      .to(gallery.book, { opacity: 0, duration: 0.25 }, ">-0.1");
  }

  gallery.observer?.disconnect();
  gallery.panel.hidden = true;
  gallery.grid.replaceChildren();
  gallery.table.hidden = false;
  gallery.openSlug = null;

  const timeline = gallery.tableTimeline;
  gallery.tableTimeline = null;

  if (timeline) {
    if (shouldAnimate) {
      await new Promise((resolve) => timeline.eventCallback("onReverseComplete", resolve).reverse());
    }
    timeline.progress(0).kill();
    gsap.set([gallery.table, gallery.book], { clearProps: "opacity,transition" });
    gsap.set(gallery.table.querySelectorAll(".gallery-book-block"), { clearProps: "transform" });
    gsap.set(gallery.table.querySelectorAll(BOOK_FACES), { clearProps: "opacity" });
    gsap.set(gallery.table.querySelectorAll(".gallery-book__cover"), {
      clearProps: "transform,transformOrigin,transition",
    });
  }

  setBooksDisabled(false);
  bookButton?.focus();
  gallery.busy = false;
}
