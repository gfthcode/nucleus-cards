// A circular walkway. Coordinates are in gallery units, +z is forward.
// The wall silhouette and the CSS paintings share the same pinhole camera.
const inner = 4.65;
const outer = 9.35;
const aisle = 7;
const wrap = (value: number, size: number) =>
  value - Math.floor(value / size) * size;

// Recycle only at the seam where both walls turn away from the camera.
// Each step adds one new work on the outer wall and moves the nearest
// outer work to the far end of the inner wall. The two runs never overlap.
const innerCount = 2;
export const frameCount = 9;
const seam = 0.82;

export const stepAt = (walk: number) => Math.floor(walk + (1 - seam));
export const firstSlot = (step: number) => wrap(step, innerCount);

function offsetAt(slot: number, step: number) {
  return slot < innerCount
    ? wrap(slot - step, innerCount)
    : innerCount + wrap(slot - innerCount - step, frameCount - innerCount);
}

export function galleryWindow(step: number, count: number) {
  return Array.from({ length: frameCount }, (_, slot) => {
    const offset = offsetAt(slot, step);
    return offset < count ? wrap(step + offset, count) : -1;
  });
}

export function project(
  width: number,
  height: number,
  walk: number,
  selected: number | null,
  zoom: number,
) {
  const portrait = Math.min(1, Math.max(0, (1.36 - width / height) * 1.4));
  const horizon = height * (0.344 + 0.021 * portrait);
  const f = width * (0.58 + 0.16 * portrait);
  const innerSlot = (n: number) => n < innerCount;
  const step = stepAt(walk);
  function theta(n: number) {
    const place = offsetAt(n, step) - (walk - step);
    return innerSlot(n)
      ? 0.1 + 0.343 * (place + 0.79 + portrait * 0.25)
      : 0.411 + 0.2 * (place - innerCount + seam + portrait * 0.3);
  }
  const lookIn = selected != null && innerSlot(selected);
  const toWall = lookIn ? 1 : -1;
  const turn = selected == null ? 0 : theta(selected) * zoom;
  const size = Math.max(
    0.82,
    Math.min(2.28, ((1.25 + portrait * 0.3) * height) / f),
  );
  const distance = Math.max(1.8, Math.min(4.3, (size * f) / (height * 0.47)));
  const radius =
    aisle + ((lookIn ? inner : outer) + toWall * distance - aisle) * zoom;
  // Look along the line of sight. A linear interpolation of the two yaw
  // angles swings a distant painting out of the frame halfway through the shot.
  function bearing(t: number, rad: number) {
    const r = lookIn ? inner : outer;
    return Math.atan2(rad - r * Math.cos(t), r * Math.sin(t));
  }
  const at = selected == null ? 0 : theta(selected);
  const yaw =
    selected == null
      ? 0.43
      : bearing(at - turn, radius) + (0.43 - bearing(at, aisle)) * (1 - zoom);
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const unit = f / 5;
  const tangent = Math.acos(inner / radius);
  const far = tangent + Math.acos(inner / outer);
  const frameHeight = size + ((distance * height * 0.47) / f - size) * zoom;
  const poses = Array.from({ length: frameCount }, (_, i) => {
    const inside = innerSlot(i);
    const r = inside ? inner : outer;
    const artHeight = frameHeight * (inside ? 1 : 1 + (1 - zoom) * 0.11);
    const artScale = (unit * artHeight) / 420;
    const a = theta(i) - turn;
    const x = r * Math.cos(a) - radius;
    const z = r * Math.sin(a);
    const side = x * cos + z * sin;
    const depth = z * cos - x * sin;
    const angle = a - yaw + ((inside ? 1 : -1) * Math.PI) / 2;
    const edge = (inside ? tangent : far) - Math.abs(a);
    // Cull at the tangent instead of letting the far ring bleed through the near wall.
    const closest = depth - Math.abs(Math.sin(angle)) * 0.355 * artHeight;
    const projected = (artHeight * f) / (Math.max(0.25, closest) * height);
    const opacity =
      depth > 0.75
        ? Math.min(
            1,
            Math.max(0, edge * 15),
            Math.max(0, (0.92 - projected) * 9),
          )
        : 0;
    const caption =
      Math.min(1, Math.max(0, (0.628 - projected) * 20)) *
      (selected !== null && selected !== i ? 1 - zoom : 1);
    return {
      opacity,
      depth,
      caption,
      transform:
        depth > 0.75
          ? `perspective(${f}px) translate3d(${side * unit}px,0,${f - depth * unit}px) rotateY(${angle}rad) scale(${artScale}) translate(-50%,-50%)`
          : "translate(-500%, -500%)",
    };
  });
  // Cast screen rays against the two cylinders. Split the path at the tangent
  // so the foreground wall has a crisp vertical end, even during a turn.
  const ground: string[] = [],
    roof: string[] = [];
  const corner =
    yaw - tangent < -Math.PI / 2 ? -1 : width / 2 + f * Math.tan(yaw - tangent);
  function trace(px: number, wall?: "inner" | "outer") {
    const q = (px - width / 2) / f;
    const b = radius * (q * cos - sin),
      k = q * q + 1;
    const disc = b * b - k * (radius * radius - inner * inner);
    const near = wall === "inner" || (wall !== "outer" && b < 0 && disc >= 0);
    const d = near
      ? (-b - Math.sqrt(Math.max(0, disc))) / k
      : (-b + Math.sqrt(b * b - k * (radius * radius - outer * outer))) / k;
    const lift = (f * (1.94 + portrait * 0.16)) / d;
    ground.push(px.toFixed(2) + "," + (horizon + lift).toFixed(2));
    roof.push(px.toFixed(2) + "," + (horizon - lift * 1.28).toFixed(2));
  }
  for (let i = 0; i <= 80; i++) {
    const x = (i * width) / 80;
    if (
      i &&
      corner > x - width / 80 &&
      corner <= x &&
      yaw - tangent > -Math.PI / 2
    ) {
      trace(corner, "inner");
      trace(corner, "outer");
    }
    trace(x);
  }
  return {
    poses,
    horizon,
    corner,
    floor: `M${ground.join(" L")} L${width},${height * 4} L0,${height * 4}Z`,
    ceiling: `M${roof.join(" L")} L${width},${-height * 4} L0,${-height * 4}Z`,
  };
}
