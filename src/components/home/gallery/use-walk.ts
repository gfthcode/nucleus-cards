"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { firstSlot, project, stepAt } from "./projection";
import { framePreview } from "./preview";

type Camera = {
  move: (delta: number) => void;
  aim: (slot: number | null) => void;
  seek: (index: number) => void;
  moved: boolean;
};

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

export function useWalk(active: boolean, onExit: () => void, start: number) {
  const scene = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera | null>(null);
  const position = useRef(start);
  const [step, setStep] = useState(start);
  const fromGrid = useRef<number | null>(null);
  const entered = useRef(false);
  useLayoutEffect(() => {
    if (!scene.current || !active) return;
    const root = scene.current;
    const wall = root.querySelector<HTMLElement>("[data-wall]")!;
    const floor = root.querySelector("path[data-floor]")!;
    const ceiling = root.querySelector("path[data-ceiling]")!;
    const frames = Array.from(
      root.querySelectorAll<HTMLElement>("[data-slot]"),
    );
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      raf = 0,
      last = 0;
    let walk = position.current,
      target = walk;
    let shown = stepAt(walk);
    let arriving = !entered.current && !reduced.matches;
    entered.current = true;
    // Start just inside the opening window so the intro never requests
    // the final card or swaps one of the featured frames on first paint.
    if (arriving) walk -= 0.16;
    let selected: number | null = null;
    let zoom = 0,
      aim = 0;
    const preview = framePreview(
      root,
      frames,
      () =>
        selected === null &&
        !root.dataset.dragging &&
        (arriving || walk === target),
      () => {
        // Stop the entrance glide only if a visitor actually reaches a frame.
        arriving = false;
        target = walk;
      },
    );
    function draw() {
      if (!w || !h) return;
      preview.invalidate();
      const next = stepAt(walk);
      if (shown !== next) {
        shown = next;
        setStep(next);
      }
      const p = project(w, h, walk, selected, zoom);
      wall.style.top = p.horizon + "px";
      floor.setAttribute("d", p.floor);
      ceiling.setAttribute("d", p.ceiling);
      root.style.setProperty(
        "--bend",
        Math.max(0, Math.min(p.corner, w)) + "px",
      );
      root.style.setProperty("--turn", String(1 - zoom));
      p.poses.forEach((pose, i) => {
        const node = frames[i];
        node.style.setProperty("--pose", pose.transform);
        node.style.opacity = String(pose.opacity);
        node.style.setProperty("--caption", String(pose.caption));
        node.style.setProperty(
          "--order",
          String(Math.round(2000 - pose.depth * 100)),
        );
        node.style.visibility = pose.opacity > 0 ? "visible" : "hidden";
      });
    }
    function tick(now: number) {
      raf = 0;
      const dt = Math.min(64, now - last);
      last = now;
      walk += (target - walk) * (1 - Math.exp(-dt / (arriving ? 358 : 125)));
      zoom += (aim - zoom) * (1 - Math.exp(-dt / 166));
      if (reduced.matches || Math.abs(walk - target) < 0.0005) walk = target;
      if (walk === target) arriving = false;
      if (reduced.matches || Math.abs(aim - zoom) < 0.0005) zoom = aim;
      if (zoom === 0 && !aim) selected = null;
      position.current = walk;
      draw();
      if (walk !== target || aim !== zoom) raf = requestAnimationFrame(tick);
      else preview.settled();
    }
    function render() {
      if (!raf) {
        last = performance.now() - 16;
        raf = requestAnimationFrame(tick);
      }
    }
    const controls: Camera = {
      moved: false,
      seek(index) {
        preview.reset();
        arriving = false;
        selected = null;
        aim = zoom = 0;
        position.current = walk = target = index;
        draw();
      },
      aim(slot) {
        preview.reset();
        arriving = false;
        target = walk;
        if (slot != null) selected = slot;
        aim = slot == null ? 0 : 1;
        render();
      },
      move(delta) {
        preview.reset();
        arriving = false;
        if (aim) {
          onExit();
          aim = 0;
        }
        target += delta;
        render();
      },
    };
    camera.current = controls;
    const resize = () => {
      preview.reset();
      w = root.clientWidth;
      h = root.clientHeight;
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    // A list selection re-enters the aisle beside that frame before zooming.
    // A plain mode switch keeps the previous walk position.
    const requested = fromGrid.current;
    fromGrid.current = null;
    if (requested !== null) {
      walk = target = position.current = shown = requested;
      arriving = false;
    }
    resize();
    if (arriving) render();
    if (requested !== null) {
      const slot = firstSlot(requested);
      controls.aim(slot);
      frames[slot].focus({ preventScroll: true });
    }

    let id = -1,
      x0 = 0,
      x = 0,
      when = 0,
      speed = 0,
      capture: Element | null = null;
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      if (e.pointerType !== "mouse") preview.reset();
      controls.moved = false;
      arriving = false;
      capture = e.target as Element;
      id = e.pointerId;
      x = x0 = e.clientX;
      when = e.timeStamp;
      speed = 0;
      target = walk;
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== id) return;
      if (!controls.moved && Math.abs(e.clientX - x0) < 6) return;
      if (!controls.moved) {
        preview.reset();
        controls.moved = true;
        capture?.setPointerCapture(e.pointerId);
        root.dataset.dragging = "true";
        if (aim) {
          aim = 0;
          onExit();
        }
      }
      const d = (x - e.clientX) / Math.max(115, w * 0.205);
      speed = 0.6 * speed + (0.4 * d) / Math.max(8, e.timeStamp - when);
      x = e.clientX;
      when = e.timeStamp;
      position.current = walk = target = walk + d;
      render();
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== id) return;
      id = -1;
      delete root.dataset.dragging;
      if (
        controls.moved &&
        e.type === "pointerup" &&
        e.timeStamp - when < 85 &&
        !reduced.matches
      )
        controls.move(clamp(speed * 160, 1.8));
    }
    // Release vertical wheel input to the rest of the homepage after a short walk.
    // Trackpads can always pan horizontally. Native vertical touch scrolling stays intact.
    let distance = 0,
      direction = 0,
      lastWheel = 0;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey || !e.cancelable) return;
      if (aim) {
        if (e.deltaY < 0 && window.scrollY <= 2) {
          e.preventDefault();
          onExit();
          controls.aim(null);
        }
        return;
      }
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      const v =
        (horizontal ? e.deltaX : e.deltaY) *
        (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      if (!horizontal) {
        if (
          window.scrollY > 2 ||
          e.clientY > root.getBoundingClientRect().top + h * 0.71
        ) {
          distance = 0;
          return;
        }
        // A fresh wheel gesture can continue the walk. A sustained
        // vertical scroll still passes through to the dashboard.
        if (e.timeStamp - lastWheel > 350 || direction !== Math.sign(v))
          distance = 0;
        lastWheel = e.timeStamp;
        direction = Math.sign(v);
        if (distance > Math.min(620, h * 0.75)) return;
        distance += Math.abs(v);
      }
      e.preventDefault();
      controls.move(clamp(v / 255, 1.25));
    }
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    root.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      preview.dispose();
      observer.disconnect();
      camera.current = null;
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      root.removeEventListener("wheel", wheel);
    };
  }, [active, onExit]);
  function enterFromGrid(index: number) {
    fromGrid.current = index;
    setStep(index);
  }
  return { scene, camera, enterFromGrid, step };
}
