import { readFileSync } from "node:fs";
export function tracciati(d) {
  // path SVG → sottotracciati di cubiche assolute
  const tok = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g);
  let i = 0, x = 0, y = 0, sx = 0, sy = 0, c = "", px, py; const out = []; let cur;
  const n = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) c = tok[i++];
    const r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (c.toLowerCase()) {
      case "m": x = n() + ox; y = n() + oy; sx = x; sy = y; cur = []; out.push(cur); c = r ? "l" : "L"; px = null; break;
      case "z": if (Math.hypot(x - sx, y - sy) > 1e-4) cur.push([[x, y], [x, y], [sx, sy], [sx, sy]]); x = sx; y = sy; px = null; break;
      case "l": case "h": case "v": { const a = [x, y]; const C = c.toLowerCase(); if (C === "h") x = n() + ox; else if (C === "v") y = n() + oy; else { x = n() + ox; y = n() + oy; } cur.push([a, a, [x, y], [x, y]]); px = null; break; }
      case "c": { const p1 = [n() + ox, n() + oy], p2 = [n() + ox, n() + oy], p3 = [n() + ox, n() + oy]; cur.push([[x, y], p1, p2, p3]); [px, py] = p2; [x, y] = p3; break; }
      case "s": { const p1 = px == null ? [x, y] : [2 * x - px, 2 * y - py]; const p2 = [n() + ox, n() + oy], p3 = [n() + ox, n() + oy]; cur.push([[x, y], p1, p2, p3]); [px, py] = p2; [x, y] = p3; break; }
      default: throw new Error("comando " + c);
    }
  }
  return out;
}
export const bez = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };
const svg = readFileSync(new URL("../../../../public/images/logo-worker-scuro-v1.svg", import.meta.url), "utf8");
export const D = [...svg.matchAll(/<path[^>]*? d="([^"]+)"/g)].map((m) => m[1])[7];
