import { memo, useMemo } from "react";
import type { Sprite } from "../station/sprites";

const OUTLINE = "#140a26";

/** Darken (amt < 0) or lighten (amt > 0) a #rrggbb colour. */
export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  const r = f(n >> 16),
    g = f((n >> 8) & 255),
    b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}${hex.length > 7 ? hex.slice(7) : ""}`;
}

/**
 * Resolves a pixel's colour:
 *  - "." is transparent
 *  - an uppercase letter uses palette[letter]
 *  - a lowercase letter with no palette entry is the same colour 30% darker (shadow side)
 */
function colourOf(ch: string, palette: Record<string, string>): string | null {
  if (ch === ".") return null;
  if (palette[ch]) return palette[ch];
  const up = ch.toUpperCase();
  if (ch !== up && palette[up]) return shade(palette[up], -0.32);
  return null;
}

/**
 * Renders a text sprite as crisp SVG rectangles. A dark outline is added around the
 * shape automatically (turn off with outline={false}), like hand-made pixel art.
 */
export const PixelArt = memo(function PixelArt({
  sprite,
  scale = 3,
  className = "",
  title,
  outline = true,
  flip = false,
}: {
  sprite: Sprite;
  scale?: number;
  className?: string;
  title?: string;
  outline?: boolean;
  flip?: boolean;
}) {
  const { rects, w, h } = useMemo(() => {
    const pad = outline ? 1 : 0;
    const rows = sprite.rows;
    const W = Math.max(...rows.map((r) => r.length));
    const H = rows.length;
    const grid: (string | null)[][] = Array.from({ length: H + pad * 2 }, () => Array(W + pad * 2).fill(null));
    rows.forEach((row, y) => [...row].forEach((ch, x) => (grid[y + pad][x + pad] = colourOf(ch, sprite.palette))));
    if (outline) {
      const solid = grid.map((r) => r.map((c) => c != null));
      for (let y = 0; y < grid.length; y++)
        for (let x = 0; x < grid[0].length; x++) {
          if (solid[y][x]) continue;
          const near = [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ].some(([dx, dy]) => solid[y + dy]?.[x + dx]);
          if (near) grid[y][x] = sprite.outline ?? OUTLINE;
        }
    }
    const out: JSX.Element[] = [];
    grid.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const c = row[x];
        let end = x + 1;
        while (end < row.length && row[end] === c) end++;
        if (c) out.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={c} />);
        x = end;
      }
    });
    return { rects: out, w: grid[0].length, h: grid.length };
  }, [sprite, outline]);

  return (
    <svg
      width={w * scale}
      height={h * scale}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      className={className}
      style={flip ? { transform: "scaleX(-1)" } : undefined}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {rects}
    </svg>
  );
});
