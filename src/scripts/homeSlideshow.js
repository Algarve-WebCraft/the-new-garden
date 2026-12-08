"use strict";

const SLIDE_DELAY = 7500;
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const smallQuery = window.matchMedia("(max-width: 425px)");
const mediumQuery = window.matchMedia("(max-width: 700px)");

let timer;
let themeObserver;
let cleanup;

document.addEventListener("astro:page-load", () => {
  cleanup?.();
  cleanup = null;

  const slideshow = document.querySelector(".slideshow");
  if (!slideshow) return;

  const slides = JSON.parse(slideshow.dataset.slides);
  const layers = [...slideshow.querySelectorAll(".slideshow__layer")];
  const total = slides.day.length;
  let index = 0;
  let frontLayer = null;
  let isDark = document.documentElement.classList.contains("dark-mode");

  const pickSize = () => (smallQuery.matches ? "s" : mediumQuery.matches ? "m" : "l");
  const setSource = (image, slideIndex) => {
    const size = pickSize();
    const entry = slides[isDark ? "night" : "day"][slideIndex][size];
    image.sizes = slides.sizes[size];
    image.srcset = entry.srcset;
    image.src = entry.src;
  };

  const preload = (slideIndex) => {
    const image = new Image();
    setSource(image, slideIndex);
    return image.decode().catch(() => {});
  };

  const show = async (slideIndex, quick = false) => {
    const nextLayer = layers.find((layer) => layer !== frontLayer);
    setSource(nextLayer, slideIndex);
    await nextLayer.decode().catch(() => {});

    nextLayer.classList.toggle("is-quick", quick);
    nextLayer.classList.remove("is-visible", "is-back");
    nextLayer.classList.add("is-front");
    frontLayer?.classList.replace("is-front", "is-back");

    requestAnimationFrame(() => nextLayer.classList.add("is-visible"));

    const previousLayer = frontLayer;
    frontLayer = nextLayer;
    nextLayer.addEventListener(
      "transitionend",
      () => {
        if (frontLayer === nextLayer) previousLayer?.classList.remove("is-visible");
      },
      { once: true },
    );
  };

  const schedule = () => {
    clearTimeout(timer);
    if (reducedMotionQuery.matches) return;

    timer = setTimeout(async () => {
      if (document.hidden) {
        schedule();
        return;
      }
      index = (index + 1) % total;
      await show(index);
      preload((index + 1) % total);
      schedule();
    }, SLIDE_DELAY);
  };

  themeObserver = new MutationObserver(() => {
    const nowDark = document.documentElement.classList.contains("dark-mode");
    if (nowDark === isDark) return;

    isDark = nowDark;
    show(index, true);
    preload((index + 1) % total);
    schedule();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  const onResize = () => {
    if (frontLayer) setSource(frontLayer, index);
  };
  mediumQuery.addEventListener("change", onResize);
  smallQuery.addEventListener("change", onResize);

  preload(1);
  schedule();

  cleanup = () => {
    clearTimeout(timer);
    themeObserver.disconnect();
    mediumQuery.removeEventListener("change", onResize);
    smallQuery.removeEventListener("change", onResize);
  };
});

document.addEventListener("astro:before-swap", () => {
  cleanup?.();
  cleanup = null;
});
