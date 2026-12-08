"use strict";

let gsap;
let ScrollTrigger;
let storyDoorContext;

document.addEventListener("astro:page-load", async () => {
  storyDoorContext?.revert();
  storyDoorContext = null;

  const doorway = document.querySelector(".story__doorway");
  if (!doorway) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (!gsap) {
    [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
    gsap.registerPlugin(ScrollTrigger);
  }

  storyDoorContext = gsap.context(() => {
    gsap
      .timeline({
        defaults: { duration: 2.4, ease: "power2.inOut" },
        scrollTrigger: { trigger: doorway, start: "bottom 90%", once: true },
      })
      .fromTo(".story__garage-panel--top", { rotationX: 0 }, { rotationX: 84 }, 0)
      .fromTo(".story__garage-panel--middle", { rotationX: 0 }, { rotationX: -168 }, 0)
      .fromTo(".story__garage-panel--bottom", { rotationX: 0 }, { rotationX: 168 }, 0)
      .fromTo("img", { filter: "brightness(0.35)" }, { filter: "brightness(1)", ease: "none" }, 0);
  }, doorway);
});
