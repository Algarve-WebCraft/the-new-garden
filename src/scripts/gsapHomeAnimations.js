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
  const headerParts = [".header__logo-link", ".header__nav a", ".header__hamburger-btn", "#dark-mode-toggle"];
  const heroParts = [".hero__line", ".hero__plaque-container", ".hero__links-container", ".slideshow"];

  const finish = () => {
    gsap.set([...headerParts, ...heroParts], { clearProps: "all" });
    html.classList.remove("home-intro-pending");
    gsap.set(bulbs, { clearProps: "--lit" });
    sessionStorage.setItem("home-intro-complete", "true");
  };

  const timeline = gsap.timeline({ onComplete: finish });

  timeline
    .set(headerParts, { opacity: 0 }, 0)
    .set(bulbs, { "--lit": 0 }, 0)
    .set(".slideshow", { filter: "brightness(0)", scale: 1.08 }, 0)
    .set(".hero__line", { y: 40, opacity: 0 }, 0)
    .set(".hero__plaque-container", { y: -40, rotate: -14, transformOrigin: "50% -30%", opacity: 0 }, 0)
    .set(".hero__links-container", { y: 20, opacity: 0 }, 0)
    .to(body, { opacity: 1, duration: 0.3, ease: "power1.out" }, 0.05);

  bulbs.forEach((bulb, index) => {
    const start = 0.35 + index * 0.13;
    timeline
      .to(bulb, { "--lit": 0.7, duration: 0.05 }, start)
      .to(bulb, { "--lit": 0.1, duration: 0.06 }, start + 0.07)
      .to(bulb, { "--lit": 1, duration: 0.18, ease: "power1.out" }, start + 0.16);
  });

  timeline
    .to(".slideshow", { filter: "brightness(1)", scale: 1, duration: 1.7, ease: "power2.inOut" }, 0.9)
    .to(".hero__plaque-container", { y: 0, rotate: 0, opacity: 1, duration: 1.4, ease: "elastic.out(1, 0.45)" }, 1.45)
    .to(".hero__line", { y: 0, opacity: 1, duration: 0.9, stagger: 0.12, ease: "power3.out" }, 1.65)
    .to(headerParts, { opacity: 1, duration: 0.6, ease: "power1.out" }, 2.1)
    .to(".hero__links-container", { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, 2.2);
}
