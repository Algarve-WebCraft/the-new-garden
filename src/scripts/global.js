"use strict";

let gsap;
let ScrollTrigger;
let scrollAnimationsContext;

document.addEventListener("astro:page-load", async () => {
  scrollAnimationsContext?.revert();
  scrollAnimationsContext = null;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!document.querySelector("[data-animate]")) return;

  if (!gsap) {
    [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
    gsap.registerPlugin(ScrollTrigger);
  }

  requestAnimationFrame(() => {
    scrollAnimationsContext = gsap.context(() => gsapScrollAnimations());
    ScrollTrigger.refresh();
  });
});

// The router only requests the new page's images after the swap, so priority images popped in on phones.
document.addEventListener("astro:before-preparation", (event) => {
  const loadPage = event.loader;

  event.loader = async () => {
    await loadPage();

    const decoding = [...event.newDocument.querySelectorAll('img[fetchpriority="high"]')].map((image) => {
      const sources = [...(image.closest("picture")?.querySelectorAll("source") ?? [])];
      const match = sources.find((source) => window.matchMedia(source.media).matches) ?? image;
      const preload = new Image();
      preload.sizes = match.getAttribute("sizes") ?? "";
      preload.srcset = match.getAttribute("srcset") ?? "";
      preload.src = image.getAttribute("src");
      return preload.decode().catch(() => {});
    });

    await Promise.race([Promise.all(decoding), new Promise((resolve) => setTimeout(resolve, 1200))]);
  };
});

const critterFeels = {
  flutter: { kick: 620, tumble: 700, stiffness: 16, damping: 4.2, property: "transform" },
  hover: { kick: 300, tumble: 220, stiffness: 9, damping: 1.8, property: "transform" },
  skid: { kick: 650, tumble: 0, stiffness: 6, damping: 7, property: "translate" },
};
const pushedCritters = new Map();
let critterFrame;
let critterTime;

document.addEventListener("click", (event) => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (event.target.closest("a, button, input, select, textarea, label, summary, [role='button']")) return;

  document.querySelectorAll("[data-push]").forEach((critter) => {
    const rect = critter.getBoundingClientRect();
    const reach = 14;
    const isHit =
      rect.width > 0 &&
      event.clientX > rect.left - reach &&
      event.clientX < rect.right + reach &&
      event.clientY > rect.top - reach &&
      event.clientY < rect.bottom + reach;

    if (isHit && Number(getComputedStyle(critter).opacity) > 0.1) pushCritter(critter, rect, event);
  });
});

function pushCritter(critter, rect, event) {
  const feel = critterFeels[critter.dataset.push];
  const state = pushedCritters.get(critter) ?? { x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0 };
  const away = Math.atan2(rect.top + rect.height / 2 - event.clientY, rect.left + rect.width / 2 - event.clientX);

  state.vx += Math.cos(away) * feel.kick;
  state.vy += Math.sin(away) * feel.kick;
  state.spin += Math.cos(away) * feel.tumble;
  pushedCritters.set(critter, state);

  if (!critterFrame) {
    critterTime = performance.now();
    critterFrame = requestAnimationFrame(moveCritters);
  }
}

function moveCritters(time) {
  const step = Math.min((time - critterTime) / 1000, 1 / 30);
  critterTime = time;

  pushedCritters.forEach((state, critter) => {
    const feel = critterFeels[critter.dataset.push];

    state.vx -= (feel.stiffness * state.x + feel.damping * state.vx) * step;
    state.vy -= (feel.stiffness * state.y + feel.damping * state.vy) * step;
    state.spin -= (feel.stiffness * state.angle + feel.damping * state.spin) * step;
    state.x += state.vx * step;
    state.y += state.vy * step;
    state.angle += state.spin * step;

    const isSettled = Math.hypot(state.x, state.y, state.vx, state.vy, state.angle, state.spin) < 0.5;

    if (isSettled || !critter.isConnected) {
      critter.style[feel.property] = "";
      pushedCritters.delete(critter);
      return;
    }

    critter.style[feel.property] =
      feel.property === "translate"
        ? `${state.x}px ${state.y}px`
        : `translate(${state.x}px, ${state.y}px) rotate(${state.angle}deg)`;
  });

  critterFrame = pushedCritters.size ? requestAnimationFrame(moveCritters) : null;
}

function gsapScrollAnimations() {
  ScrollTrigger.defaults({ markers: false });

  const animatedElements = document.querySelectorAll("[data-animate]:not([data-animate-group] [data-animate])");

  animatedElements.forEach((el) => {
    const animationType = el.dataset.animate;
    const isReversible = el.hasAttribute("data-reversible");
    const addScrub = el.hasAttribute("data-scrub");
    let animationStyles = { opacity: 0, duration: 1, ease: "power4.out" };

    switch (animationType) {
      case "slide-up":
        animationStyles = { ...animationStyles, y: 150 };
        break;
      case "slide-down":
        animationStyles = { ...animationStyles, y: -150 };
        break;
      case "slide-left":
        animationStyles = { ...animationStyles, x: -150 };
        break;
      case "slide-right":
        animationStyles = { ...animationStyles, x: 150 };
        break;
      case "slide-up-fast":
        animationStyles = { ...animationStyles, y: 150, duration: 0.2 };
        break;
      case "slide-down-fast":
        animationStyles = { ...animationStyles, y: -150, duration: 0.2 };
        break;
      case "slide-left-fast":
        animationStyles = { ...animationStyles, x: -150, duration: 0.2 };
        break;
      case "slide-right-fast":
        animationStyles = { ...animationStyles, x: 150, duration: 0.2 };
        break;
      case "fade-in":
      default:
        animationStyles = { ...animationStyles, scale: 0.8, duration: 1 };
        break;
      case "scale-up":
        animationStyles = { ...animationStyles, scale: 0.85, duration: 1.5 };
        break;
      case "scale-down":
        gsap.from(el, {
          scale: 1.75,
          opacity: 0,
          duration: 1,
          ease: "power2.out",
          clearProps: "transform, opacity",
          scrollTrigger: {
            scrub: addScrub ? 5 : false,
            once: isReversible ? false : true,
            trigger: el,
            start: "top 70%",
          },
        });
        return;
      case "shutter-left":
        animationStyles = {
          ...animationStyles,
          clipPath: "inset(0 100% 0 0)",
          opacity: 1,
          duration: 0.85,
        };
        break;
      case "shutter-horizontal":
        gsap.fromTo(
          el,
          { clipPath: "inset(0 50% 0 50%)" },
          {
            clipPath: "inset(0 0% 0 0%)",
            duration: 0.5,
            ease: "power1.out",
            clearProps: "transform, opacity",
            scrollTrigger: {
              scrub: addScrub ? 5 : false,
              once: isReversible ? false : true,
              trigger: el,
              start: "top 80%",
            },
          },
        );
        return;
      case "shutter-vertical":
        gsap.fromTo(
          el,
          { clipPath: "inset(50% 0 50% 0)" },
          {
            clipPath: "inset(-10% -10% -10% -10%)",
            duration: 2.5,
            ease: "power2.out",
            clearProps: "transform, opacity",
            scrollTrigger: {
              scrub: addScrub ? 5 : false,
              once: isReversible ? false : true,
              trigger: el,
              start: "top 75%",
            },
          },
        );
        return;
    }

    gsap.from(el, {
      ...animationStyles,
      clearProps: "transform, opacity",
      scrollTrigger: {
        trigger: el,
        start: "top 80%",
        end: "top 45%",
        scrub: addScrub ? 5 : false,
        once: isReversible ? false : true,
        toggleActions: isReversible ? "play none none reverse" : "play none none none",
      },
    });
  });

  document.querySelectorAll("[data-animate-group]").forEach((group) => {
    const triggerStartPoint = group.dataset.animateStart || "top 70%";
    const staggerSeconds = group.dataset.animateStagger || "0";

    group.querySelectorAll("[data-animate]").forEach((el) => {
      const animationType = el.dataset.animate;
      let animationStyles = { opacity: 0, ease: "power4.out" };

      switch (animationType) {
        case "slide-left":
          animationStyles.x = -120;
          break;
        case "slide-right":
          animationStyles.x = 120;
          break;
        case "slide-up":
          animationStyles.y = 120;
          break;
        case "slide-down":
          animationStyles.y = -120;
          break;
      }

      gsap.set(el, animationStyles);
    });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: group,
        start: triggerStartPoint,
        once: true,
      },
    });

    tl.to(group.querySelectorAll("[data-animate]"), {
      x: 0,
      y: 0,
      opacity: 1,
      ease: "power2.out",
      duration: 1,
      stagger: staggerSeconds,
    });
  });
}
