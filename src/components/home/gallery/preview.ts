// Measure the original wall once per camera position. An enlarged print must
// not move its own trigger, or mask a neighbouring print when browsing across.
type Frame = { node: HTMLElement; box: DOMRect };

function previewPlacement(stage: DOMRect, box: DOMRect, node: HTMLElement) {
  const { width, height } = stage;
  const center = box.left + box.width / 2 - stage.left;
  const compact = width <= 600 || width / height <= 0.8;
  const left = compact ? 12 : 65;
  const top = compact ? height * 0.06 + 27 : 14;
  // Measure at the unscaled size so long names and set titles can wrap.
  const label = node.querySelector<HTMLElement>("[data-placard]")!;
  const progress = node
    .closest("[data-grid]")!
    .querySelector("[data-gallery-progress]")!;
  const bottom = Math.min(
    height * 0.73,
    progress.getBoundingClientRect().top - stage.top - 10,
  );
  const full = node.offsetHeight + label.offsetHeight;
  const scale = Math.min(
    (bottom - top) / full,
    (width - left - 18) / node.offsetWidth,
    Math.min(570, Math.max(box.height * 1.32, height * 0.46, 350)) /
      node.offsetHeight,
  );
  const half = (scale * node.offsetWidth) / 2;
  const x = Math.min(width - half - 18, Math.max(left + half, center));
  const horizon = box.top + box.height / 2 - stage.top;
  const halfHeight = (scale * node.offsetHeight) / 2;
  const y = Math.max(
    top + halfHeight,
    Math.min(horizon, bottom - scale * full + halfHeight),
  );
  return {
    x: x - width / 2,
    y: y - horizon,
    scale,
  };
}

export function framePreview(
  root: HTMLElement,
  frames: HTMLElement[],
  canPreview: () => boolean,
  holdCamera: () => void,
) {
  const mouse = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let current: HTMLElement | null = null;
  let wall: Frame[] | undefined;
  let pending = 0;
  let pointer: PointerEvent | null = null;
  const returning = new Map<HTMLElement, Animation>();

  function measure() {
    // After a resize or camera move, read only the new resting poses.
    for (const animation of returning.values()) animation.cancel();
    returning.clear();
    return frames
      .filter((node) => !node.hidden && Number(node.style.opacity) > 0)
      .map((node) => ({ node, box: node.getBoundingClientRect() }));
  }

  function show(frame: Frame | null) {
    const node = frame?.node ?? null;
    if (node === current) return;
    if (current) {
      const prev = current;
      const from = getComputedStyle(prev).transform;
      delete prev.dataset.peek;
      // The end pose belongs to the camera, including during click-to-zoom.
      if (!reduced.matches) {
        const animation = prev.animate(
          [{ transform: from, zIndex: 2100 }, {}],
          {
            duration: 180,
            easing: "ease-out",
          },
        );
        returning.set(prev, animation);
        animation.onfinish = () => returning.delete(prev);
      }
    }
    current = node;
    if (!node || !frame) return;
    holdCamera();
    returning.get(node)?.cancel();
    returning.delete(node);
    const { x, y, scale } = previewPlacement(
      root.getBoundingClientRect(),
      frame.box,
      node,
    );
    node.style.setProperty(
      "--peek-pose",
      `translate3d(${x}px,${y}px,0) scale(${scale}) translate(-50%,-50%)`,
    );
    node.dataset.peek = "true";
  }
  function hide() {
    cancelAnimationFrame(pending);
    pending = 0;
    pointer = null;
    show(null);
  }
  function reset() {
    hide();
    wall = undefined;
  }
  function inspect() {
    pending = 0;
    if (!pointer || !canPreview()) return;
    const { clientX: x, clientY: y } = pointer;
    wall ??= measure();
    let nearest: Frame | null = null;
    let distance = 22;
    for (const frame of wall) {
      const { node, box } = frame;
      if (Number(node.style.opacity) < 0.5) continue;
      const d = Math.hypot(
        Math.max(0, box.left - x, x - box.right),
        Math.max(0, box.top - y, y - box.bottom),
      );
      if (d < distance) {
        nearest = frame;
        distance = d;
      }
    }
    // Keep the preview while reading the enlarged face or its label.
    if (distance > 0 && current?.matches(":hover")) return;
    show(nearest);
  }
  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse" || !mouse.matches || event.buttons)
      return;
    pointer = event;
    if (!pending) pending = requestAnimationFrame(inspect);
  }
  function focus(event: FocusEvent) {
    const node = event.target;
    if (
      node instanceof HTMLElement &&
      node.matches("[data-painting]:focus-visible") &&
      canPreview()
    ) {
      wall ??= measure();
      show(wall.find((frame) => frame.node === node) ?? null);
    }
  }
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerleave", hide);
  root.addEventListener("pointercancel", hide);
  root.addEventListener("focusin", focus);
  root.addEventListener("focusout", hide);
  window.addEventListener("blur", hide);
  window.addEventListener("scroll", reset, { passive: true });
  return {
    reset,
    invalidate() {
      if (!current) wall = undefined;
    },
    settled() {
      if (pointer && !pending && !current)
        pending = requestAnimationFrame(inspect);
    },
    dispose() {
      cancelAnimationFrame(pending);
      for (const animation of returning.values()) animation.cancel();
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", hide);
      root.removeEventListener("pointercancel", hide);
      root.removeEventListener("focusin", focus);
      root.removeEventListener("focusout", hide);
      window.removeEventListener("blur", hide);
      window.removeEventListener("scroll", reset);
    },
  };
}
