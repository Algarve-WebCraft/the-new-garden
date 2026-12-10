"use strict";

import { gsap } from "gsap";

export function gsapOpeningHomeAnimations() {
  const body = document.body;
  const html = document.documentElement;

  if (!body.classList.contains("home")) return;

  if (!html.classList.contains("home-intro-pending")) {
    gsap.set(body, { opacity: 1 });
    return;
  }

  const bulbs = gsap.utils.toArray(".header .bulb").filter((bulb) => bulb.offsetParent);
  const swags = gsap.utils.toArray(".header .header__swag").filter((swag) => swag.getBoundingClientRect().width);
  const headerParts = [".header__logo-link", ".header__nav a", ".header__hamburger-btn", "#dark-mode-toggle"];
  const heroParts = [".hero__line", ".hero__plaque-container", ".hero__links-container", ".slideshow"];

  const swagRects = swags.map((swag) => swag.getBoundingClientRect());
  const festoonLeft = Math.min(...swagRects.map((rect) => rect.left));
  const festoonWidth = Math.max(...swagRects.map((rect) => rect.right)) - festoonLeft;
  const wireStart = 0.4;
  const wireDuration = 0.9;
  const alongWire = (x) => wireStart + (wireDuration * (x - festoonLeft)) / festoonWidth;
  const restingLit = (index, bulb) => (html.classList.contains("dark-mode") || bulb.closest(".bulb-lit") ? 1 : 0);

  const finish = () => {
    gsap.set([...headerParts, ...heroParts, ...bulbs, ...swags], { clearProps: "all" });
    html.classList.remove("home-intro-pending");
    sessionStorage.setItem("home-intro-complete", "true");
  };

  const timeline = gsap.timeline({ onComplete: finish });

  timeline
    .set(headerParts, { opacity: 0 }, 0)
    .set(swags, { clipPath: "polygon(0 -100%, 0 -100%, 0 300%, 0 300%)" }, 0)
    .set(bulbs, { "--lit": 0, opacity: 0, y: -8, rotate: -18, transformOrigin: "50% 0" }, 0)
    .set(".slideshow", { filter: "brightness(0.2)", scale: 1.08 }, 0)
    .set(".hero__line", { y: 40, opacity: 0 }, 0)
    .set(".hero__plaque-container", { y: -40, rotate: -14, transformOrigin: "50% -30%", opacity: 0 }, 0)
    .set(".hero__links-container", { y: 20, opacity: 0 }, 0)
    .to(body, { opacity: 1, duration: 1, ease: "sine.inOut" }, 0);

  swags.forEach((swag, index) => {
    const { left, width } = swagRects[index];
    timeline.to(
      swag,
      {
        clipPath: "polygon(0 -100%, 100% -100%, 100% 300%, 0 300%)",
        duration: (wireDuration * width) / festoonWidth,
        ease: "none",
      },
      alongWire(left),
    );
  });

  bulbs.forEach((bulb) => {
    const { left, width } = bulb.getBoundingClientRect();
    const start = alongWire(left + width / 2);
    timeline
      .to(bulb, { opacity: 1, duration: 0.2, ease: "power1.out" }, start)
      .to(bulb, { y: 0, rotate: 0, duration: 1.2, ease: "elastic.out(1, 0.4)" }, start)
      .to(bulb, { "--lit": 0.7, duration: 0.05 }, start + 0.3)
      .to(bulb, { "--lit": 0.1, duration: 0.06 }, start + 0.37)
      .to(bulb, { "--lit": 1, duration: 0.3, ease: "power1.out" }, start + 0.46);
  });

  timeline
    .to(".slideshow", { filter: "brightness(1)", scale: 1, duration: 1.9, ease: "sine.inOut" }, 0.9)
    .to(".hero__plaque-container", { y: 0, rotate: 0, opacity: 1, duration: 1.4, ease: "elastic.out(1, 0.45)" }, 1.5)
    .to(".hero__line", { y: 0, opacity: 1, duration: 1, stagger: 0.14, ease: "power3.out" }, 1.7)
    .to(headerParts, { opacity: 1, duration: 0.8, ease: "sine.inOut" }, 1.9)
    .to(".hero__links-container", { y: 0, opacity: 1, duration: 0.8, ease: "power3.out" }, 2.1)
    .to(bulbs, { "--lit": restingLit, duration: 0.7, ease: "sine.inOut" }, 2.8);
}
