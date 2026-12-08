"use strict";

let gsap;
let ScrollTrigger;
let photoLineContext;
let photoLineMedia;
let pinnedLine = null;

const DRAG_THRESHOLD = 6;

document.addEventListener("astro:page-load", async () => {
  photoLineMedia?.revert();
  photoLineContext?.revert();
  photoLineMedia = null;
  photoLineContext = null;

  const section = document.querySelector(".photo-line-container");
  if (!section) return;
  setUpDrag(section);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (!gsap) {
    [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
    gsap.registerPlugin(ScrollTrigger);
  }

  photoLineContext = gsap.context(() => {
    photoLineMedia = gsap.matchMedia();

    photoLineMedia.add("(width > 64rem)", () => {
      const prints = section.querySelector(".photo-line__prints");
      const printButtons = gsap.utils.toArray(".photo-line__print", section);
      const getTravel = () => Math.max(0, prints.scrollWidth - document.documentElement.clientWidth);
      const sway = gsap.quickTo(printButtons, "rotation", { duration: 0.8, ease: "power3.out" });

      section.classList.add("is-pinned");

      const tween = gsap.to(prints, {
        x: () => -getTravel(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${getTravel() / 1.5}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => sway(gsap.utils.clamp(-5, 5, self.getVelocity() / 400)),
        },
      });

      const onFocus = (event) => {
        const print = event.target.closest(".photo-line__print");
        const trigger = tween.scrollTrigger;
        if (!print || !trigger || !print.matches(":focus-visible")) return;

        const travel = getTravel();
        const block = print.closest(".photo-line__print-block");
        const target = block.offsetLeft + block.offsetWidth / 2 - document.documentElement.clientWidth / 2;
        const progress = travel ? gsap.utils.clamp(0, 1, target / travel) : 0;
        window.scrollTo({ top: trigger.start + progress * (trigger.end - trigger.start), behavior: "instant" });
      };

      section.addEventListener("focusin", onFocus);
      pinnedLine = { trigger: tween.scrollTrigger, getTravel };

      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      return () => {
        section.removeEventListener("focusin", onFocus);
        pinnedLine = null;
        section.classList.remove("is-pinned");
      };
    });
  });
});

function setUpDrag(section) {
  const track = section.querySelector(".photo-line__track-container");
  if (track.dataset.draggable === "true") return;
  track.dataset.draggable = "true";

  let drag = null;
  let dragged = false;

  track.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || (!pinnedLine && event.pointerType === "touch")) return;
    drag = { x: event.clientX, start: pinnedLine ? window.scrollY : track.scrollLeft };
    dragged = false;
  });

  track.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const distance = event.clientX - drag.x;
    if (!dragged && Math.abs(distance) < DRAG_THRESHOLD) return;

    if (!dragged) {
      dragged = true;
      track.setPointerCapture(event.pointerId);
      track.classList.add("is-dragging");
    }

    if (pinnedLine) {
      const { trigger, getTravel } = pinnedLine;
      const scrollPerPixel = (trigger.end - trigger.start) / getTravel();
      window.scrollTo({ top: drag.start - distance * scrollPerPixel, behavior: "instant" });
    } else {
      track.scrollLeft = drag.start - distance;
    }
  });

  const endDrag = () => {
    drag = null;
    track.classList.remove("is-dragging");
  };

  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
  track.addEventListener("dragstart", (event) => event.preventDefault());
  track.addEventListener(
    "click",
    (event) => {
      if (!dragged) return;
      dragged = false;
      event.stopPropagation();
    },
    true,
  );
}

document.addEventListener("astro:before-swap", () => {
  pinnedLine = null;
  photoLineMedia?.revert();
  photoLineContext?.revert();
  photoLineMedia = null;
  photoLineContext = null;
});
