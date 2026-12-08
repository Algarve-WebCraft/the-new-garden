"use strict";

const SWIPE_THRESHOLD = 50;
const DRAG_THRESHOLD = 6;
const ZOOM_SCALE = 2.5;

let items = [];
let currentIndex = 0;
let opener = null;
let zoomed = false;
let dragged = false;

export function openPhotoViewer(photoItems, startIndex = 0, openerElement = null) {
  const dialog = document.querySelector("#photo-viewer");
  if (!dialog || !photoItems.length) return;

  setUpViewer(dialog);
  items = photoItems;
  currentIndex = startIndex;
  opener = openerElement;

  dialog.showModal();
  showPhoto(dialog);
}

function setUpViewer(dialog) {
  if (dialog.dataset.initialized === "true") return;
  dialog.dataset.initialized = "true";

  const stage = dialog.querySelector(".photo-viewer__stage");
  const image = dialog.querySelector(".photo-viewer__image");
  let pointerStart = null;

  dialog.querySelector(".photo-viewer__close").addEventListener("click", () => dialog.close());
  dialog.querySelector(".photo-viewer__prev").addEventListener("click", () => step(dialog, -1));
  dialog.querySelector(".photo-viewer__next").addEventListener("click", () => step(dialog, 1));

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") step(dialog, -1);
    if (event.key === "ArrowRight") step(dialog, 1);
  });

  dialog.addEventListener("click", (event) => {
    if (dragged) return;
    if (event.target === dialog || event.target === stage) dialog.close();
  });

  image.addEventListener("click", (event) => {
    if (!items[currentIndex]?.zoomable || dragged) return;
    if (!zoomed) {
      image.style.transformOrigin = `${(event.offsetX / image.offsetWidth) * 100}% ${(event.offsetY / image.offsetHeight) * 100}%`;
    }
    setZoom(image, !zoomed);
  });

  dialog.addEventListener("close", () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  stage.addEventListener("pointerdown", (event) => {
    const [originX, originY] = getComputedStyle(image).transformOrigin.split(" ").map(parseFloat);
    pointerStart = {
      x: event.clientX,
      y: event.clientY,
      originX: (originX / image.offsetWidth) * 100,
      originY: (originY / image.offsetHeight) * 100,
    };
    dragged = false;
  });

  dialog.addEventListener("pointermove", (event) => {
    if (!zoomed || !pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD) dragged = true;
    const x = pointerStart.originX - (dx / (image.offsetWidth * (ZOOM_SCALE - 1))) * 100;
    const y = pointerStart.originY - (dy / (image.offsetHeight * (ZOOM_SCALE - 1))) * 100;
    image.style.transformOrigin = `${Math.min(100, Math.max(0, x))}% ${Math.min(100, Math.max(0, y))}%`;
  });

  dialog.addEventListener("pointerup", (event) => {
    if (pointerStart === null) return;
    const distance = event.clientX - pointerStart.x;
    pointerStart = null;
    if (!zoomed && Math.abs(distance) >= SWIPE_THRESHOLD) step(dialog, distance < 0 ? 1 : -1);
  });

  dialog.addEventListener("pointercancel", () => {
    pointerStart = null;
  });

  dialog.querySelector(".photo-viewer__image").addEventListener("load", (event) => {
    const image = event.target;
    image.style.setProperty("--ratio", image.naturalWidth / image.naturalHeight);
  });

  dialog.querySelector(".photo-viewer__image").addEventListener("error", () => {
    dialog.querySelector(".photo-viewer__image").hidden = true;
    dialog.querySelector(".photo-viewer__missing").hidden = false;
  });
}

function setZoom(image, on) {
  zoomed = on;
  image.classList.toggle("is-zoomed", on);
}

function step(dialog, direction) {
  if (items.length < 2) return;
  currentIndex = (currentIndex + direction + items.length) % items.length;
  showPhoto(dialog);
}

function showPhoto(dialog) {
  const item = items[currentIndex];
  const image = dialog.querySelector(".photo-viewer__image");
  const hasNeighbours = items.length > 1;

  dialog.querySelector(".photo-viewer__missing").hidden = true;
  image.hidden = false;
  image.classList.toggle("is-zoomable", Boolean(item.zoomable));
  setZoom(image, false);
  image.removeAttribute("srcset");
  image.removeAttribute("sizes");
  image.alt = item.alt ?? "";
  image.style.setProperty("--ratio", photoRatio(item));
  if (item.srcset) {
    image.sizes = photoSizes(dialog, item);
    image.srcset = item.srcset;
  }
  image.src = item.src;

  dialog.querySelector(".photo-viewer__counter").textContent = `${currentIndex + 1} of ${items.length}`;
  dialog.querySelector(".photo-viewer__prev").hidden = !hasNeighbours;
  dialog.querySelector(".photo-viewer__next").hidden = !hasNeighbours;

  if (hasNeighbours) {
    [1, -1].forEach((offset) => {
      const neighbour = items[(currentIndex + offset + items.length) % items.length];
      const preload = new Image();
      if (neighbour.srcset) {
        preload.sizes = photoSizes(dialog, neighbour);
        preload.srcset = neighbour.srcset;
      }
      preload.src = neighbour.src;
    });
  }
}

function photoRatio(item) {
  return item.width && item.height ? item.width / item.height : 1.5;
}

function photoSizes(dialog, item) {
  const stage = dialog.querySelector(".photo-viewer__stage");
  const style = getComputedStyle(stage);
  const width = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  return `${Math.round(Math.min(width, height * photoRatio(item)))}px`;
}
