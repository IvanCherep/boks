// A red enamel snap on a flat yellow backing. Render once per elevation;
// translating the ribbon never samples a different part of the highlight.
const caps: HTMLCanvasElement[] = [];
const bell = (x: number) => Math.exp(-x * x);
export function fastener(pressed: boolean) {
  const id = +pressed;
  if (caps[id]) return caps[id];
  const image = document.createElement("canvas");
  const side = 360;
  image.width = image.height = side;
  const c = image.getContext("2d")!;
  const pixels = c.createImageData(side, side),
    data = pixels.data;
  const lift = pressed ? 0.34 : 1;
  const drop = 0.127 * lift;
  const penumbra = 0.044 + 0.042 * lift;
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const x = ((i + 0.5) * 3) / side - 1.5,
        y = ((j + 0.5) * 3) / side - 1.5;
      const k = (j * side + i) * 4;
      const r = Math.sqrt(x * x + y * y);
      const gap = Math.max(0, r - 1);
      if (gap > 0.478) continue;
      // Two lights. A tight seat occludes the local yellow return. The
      // larger, oblique source casts a separate, warmer penumbra.
      const sx = x - drop * 0.66,
        sy = y - drop;
      const d = Math.sqrt(sx * sx + sy * sy);
      const cast =
        (0.25 + 0.19 * lift) / (1 + Math.exp(((d - 0.964) * 2.05) / penumbra));
      const seat = 0.46 * Math.exp(-gap / 0.036);
      const ambient = 0.14 * bell(Math.max(0, d - 0.912) / 0.21);
      const alpha = 1 - (1 - seat) * (1 - cast) * (1 - ambient);
      const cover = Math.max(0, Math.min(1, 0.5 + ((1 - r) * side) / 3));
      const a = cover + alpha * (1 - cover);
      if (a < 0.001) continue;
      const face = cover / a,
        shadow = 1 - face;
      data[k + 3] = 255 * a;
      data[k] = 75 * shadow;
      data[k + 1] = 23 * shadow;
      if (!cover) continue;

      // Flat crown turning into a toroidal shoulder with a narrow return
      // at its base. The face, shoulder and ambient rim share one normal.
      const rho = Math.min(1, r);
      const bevel = Math.max(0, (rho - 0.768) / 0.232);
      const theta = 0.154 * rho + 1.53 * bevel ** 1.54;
      const slope = Math.sin(theta) / Math.max(r, 0.000001);
      const nx = x * slope,
        ny = y * slope,
        nz = Math.cos(theta);
      const nl = -nx * 0.53 - ny * 0.69 + nz * 0.495;
      const key = Math.max(0, nl);
      const spec = Math.max(0, -0.31 * nx - 0.401 * ny + 0.862 * nz);
      const glint = spec ** 32;
      const light = bell((x + 0.43) / 0.81) * bell((y + 0.6) / 0.67);
      const shadowRim = bell((r - 0.986) / 0.022);
      const bounce = bell((r - 0.951) / 0.025) * Math.max(0, ny + 0.28 * nx);
      // A faint, fixed microfinish avoids a moving noise field.
      const grain = 1.9 * Math.sin(i * 79.31 + j * 7.33 + i * j * 1.46);
      const mild = light * (1 - 0.25 * bevel);
      const shade = grain - 19 * shadowRim - 5 * id;
      data[k] +=
        face *
        (134 +
          key * 88 +
          24 * nz +
          30 * mild +
          16 * glint +
          45 * bounce +
          shade -
          10 * y -
          6 * x);
      data[k + 1] +=
        face *
        (10 +
          key * 34 +
          4 * nz +
          18 * mild +
          43 * glint +
          18 * bounce +
          0.45 * shade -
          5 * y);
      data[k + 2] +=
        face *
        (16 +
          key * 22 +
          3 * nz +
          14 * mild +
          41 * glint +
          4 * bounce +
          0.45 * shade -
          3 * y);
    }
  c.putImageData(pixels, 0, 0);
  caps[id] = image;
  return image;
}
