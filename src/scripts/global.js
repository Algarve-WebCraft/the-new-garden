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
