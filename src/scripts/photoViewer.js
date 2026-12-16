"use strict";

const SWIPE_THRESHOLD = 50;
const DRAG_THRESHOLD = 6;
const ZOOM_SCALE = 2.5;
const MAX_SCALE = 5;
const DOUBLE_TAP_MS = 300;

let items = [];
let currentIndex = 0;
let opener = null;
let zoom = { scale: 1, x: 0, y: 0 };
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
  const pointers = new Map();
  let gesture = null;
  let pinched = false;
  let pointerType = "mouse";
  let lastTap = 0;

  const startGesture = () => {
    const rect = image.getBoundingClientRect();
    const points = [...pointers.values()];
    gesture = {
      ...measure(points),
      scale: zoom.scale,
      x: zoom.x,
      y: zoom.y,
      centerX: rect.left + rect.width / 2 - zoom.x,
      centerY: rect.top + rect.height / 2 - zoom.y,
    };
  };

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
    if (!items[currentIndex]?.zoomable || dragged || pointerType === "touch") return;
    toggleZoom(image, event.clientX, event.clientY);
  });

  dialog.addEventListener("close", () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });

  stage.addEventListener("pointerdown", (event) => {
    pointerType = event.pointerType;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      dragged = false;
      pinched = false;
    } else {
      pinched = true;
    }
    startGesture();
  });

  dialog.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const { distance, midX, midY } = measure([...pointers.values()]);
    if (Math.hypot(midX - gesture.midX, midY - gesture.midY) > DRAG_THRESHOLD) dragged = true;
    if (!items[currentIndex]?.zoomable || (pointers.size === 1 && zoom.scale === 1)) return;

    const scale = Math.min(
      MAX_SCALE,
      Math.max(1, gesture.scale * (gesture.distance ? distance / gesture.distance : 1)),
    );
    const pointX = (gesture.midX - gesture.centerX - gesture.x) / gesture.scale;
    const pointY = (gesture.midY - gesture.centerY - gesture.y) / gesture.scale;

    image.classList.add("is-moving");
    applyZoom(image, scale, midX - gesture.centerX - pointX * scale, midY - gesture.centerY - pointY * scale);
  });

  const endPointer = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);

    if (pointers.size) {
      startGesture();
      return;
    }

    image.classList.remove("is-moving");
    if (event.type === "pointercancel" || pinched) return;

    const distance = event.clientX - gesture.midX;
    if (zoom.scale === 1 && Math.abs(distance) >= SWIPE_THRESHOLD) {
      step(dialog, distance < 0 ? 1 : -1);
      return;
    }

    if (pointerType !== "touch" || dragged || event.target !== image || !items[currentIndex]?.zoomable) return;
    if (event.timeStamp - lastTap < DOUBLE_TAP_MS) {
      toggleZoom(image, event.clientX, event.clientY);
      lastTap = 0;
    } else {
      lastTap = event.timeStamp;
    }
  };

  dialog.addEventListener("pointerup", endPointer);
  dialog.addEventListener("pointercancel", endPointer);

  image.addEventListener("load", () => {
    image.style.setProperty("--ratio", image.naturalWidth / image.naturalHeight);
  });

  image.addEventListener("error", () => {
    image.hidden = true;
    dialog.querySelector(".photo-viewer__missing").hidden = false;
  });
}

function measure(points) {
  const [first, second = first] = points;
  return {
    distance: Math.hypot(second.x - first.x, second.y - first.y),
    midX: (first.x + second.x) / 2,
    midY: (first.y + second.y) / 2,
  };
}

function toggleZoom(image, clientX, clientY) {
  if (zoom.scale > 1) {
    applyZoom(image, 1, 0, 0);
    return;
  }

  const rect = image.getBoundingClientRect();
  const offsetX = clientX - (rect.left + rect.width / 2);
  const offsetY = clientY - (rect.top + rect.height / 2);
  applyZoom(image, ZOOM_SCALE, -offsetX * (ZOOM_SCALE - 1), -offsetY * (ZOOM_SCALE - 1));
}

function applyZoom(image, scale, x, y) {
  const maxX = (image.offsetWidth * (scale - 1)) / 2;
  const maxY = (image.offsetHeight * (scale - 1)) / 2;

  zoom = {
    scale,
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
  };
  image.style.scale = scale;
  image.style.translate = `${zoom.x}px ${zoom.y}px`;
  image.classList.toggle("is-zoomed", scale > 1);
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
  applyZoom(image, 1, 0, 0);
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
