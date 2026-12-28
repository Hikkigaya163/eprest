import {
  createCanvas,
  GlobalFonts,
  loadImage,
  type SKRSContext2D,
} from "@napi-rs/canvas";
import path from "node:path";
import type { Page, Photo } from "./format";
const navy = "#092746",
  ink = "#152f49",
  secondary = "#49607a",
  gold = "#ffc129",
  blue = "#0e54aa";
function fonts() {
  for (const weight of [450, 700]) {
    const alias = "Eprest" + weight;
    if (
      !GlobalFonts.has(alias) &&
      !GlobalFonts.registerFromPath(
        path.join(
          process.cwd(),
          "lib",
          "fontes",
          "montserrat-" + weight + ".ttf",
        ),
        alias,
      )
    )
      throw Error("Fonte de leitura indisponível.");
  }
}
const font = (size: number, bold = false) =>
  size + "px Eprest" + (bold ? "700" : "450");
function wrap(
  ctx: SKRSContext2D,
  s: string,
  width: number,
  size: number,
  bold = false,
) {
  ctx.font = font(size, bold);
  const lines: string[] = [];
  let line = "";
  for (const w of s.replace(/₂/g, "2").replace(/→/g, "›").split(/\s+/)) {
    if (!w) continue;
    const next = line ? line + " " + w : w;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    if (ctx.measureText(w).width <= width) {
      line = w;
      continue;
    }
    for (const c of w) {
      if (ctx.measureText(line + c).width > width) {
        lines.push(line);
        line = "";
      }
      line += c;
    }
  }
  if (line) lines.push(line);
  return lines;
}
type Paint = (c: SKRSContext2D) => void | Promise<void>;
export function layout(page: Page, compact: boolean) {
  fonts();
  const W = compact ? 368 : 720,
    pad = compact ? 19 : 38,
    inner = W - pad * 2;
  const m = createCanvas(2, 2).getContext("2d");
  const ops: Paint[] = [];
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ops.push((c) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    });
  }
  function label(
    lines: string[],
    x: number,
    y: number,
    sz: number,
    lh: number,
    color = ink,
    bold = false,
  ) {
    ops.push((c) => {
      c.fillStyle = color;
      c.font = font(sz, bold);
      lines.forEach((line, i) => c.fillText(line, x, y + sz + lh * i));
    });
  }
  function image(
    p: Photo,
    x: number,
    y: number,
    w: number,
    h: number,
    crop = false,
  ) {
    ops.push(async (c) => {
      const pic = await loadImage(Buffer.from(p.data, "base64"));
      const scale = Math.max(w / p.width, h / p.height);
      if (crop)
        c.drawImage(
          pic,
          (p.width - w / scale) / 2,
          (p.height - h / scale) / 2,
          w / scale,
          h / scale,
          x,
          y,
          w,
          h,
        );
      else c.drawImage(pic, x, y, w, h);
    });
  }
  let y = 0;
  const size = compact ? 24 : 30,
    lh = size + 6;
  const heading = wrap(m, page.heading, inner, size, true);
  const hero = !!page.cover;
  const height = (hero ? (compact ? 116 : 149) : 64) + lh * heading.length;
  if (page.cover) {
    image(page.cover, 0, 0, W, height, true);
    ops.push((c) => {
      const g = c.createLinearGradient(0, 0, W, height / 3);
      g.addColorStop(0, "rgba(4,27,52,.98)");
      g.addColorStop(0.64, "rgba(4,27,52,.82)");
      g.addColorStop(1, "rgba(4,27,52,.36)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, height);
    });
  } else rect(0, 0, W, height, "#f1f6fa");
  const top = hero ? height - (lh * heading.length + 58) : 19;
  rect(pad, top + 5, 24, 4, gold);
  const cap = "CAPÍTULO " + String(page.chapter).padStart(2, "0");
  label([cap], pad + 34, top, 12, 15, hero ? gold : blue, true);
  if (page.source && m.measureText(page.source).width < inner * 1.25) {
    m.font = font(12);
    const len = m.measureText(page.source).width;
    if (len < inner - 145)
      label(
        [page.source],
        W - pad - len,
        top,
        12,
        15,
        hero ? "#eef5ff" : secondary,
      );
  }
  label(heading, pad, top + 24, size, lh, hero ? "#fff" : navy, true);
  y = height + (compact ? 21 : 27);
  for (const b of page.blocks) {
    if (b.kind === "photo") {
      const scale = Math.min(
        inner / b.photo.width,
        (compact ? 300 : 360) / b.photo.height,
      );
      const w = b.photo.width * scale,
        h = b.photo.height * scale;
      image(b.photo, (W - w) / 2, y, w, h);
      y += h + 7;
      const lines = wrap(m, b.text, inner, 14);
      label(lines, pad, y, 14, 20, secondary);
      y += lines.length * 20 + 14;
    } else if (b.kind === "table") {
      const heads = b.rows[0],
        n = heads.length;
      const weights = heads.map((_, i) =>
        Math.sqrt(Math.max(7, ...b.rows.map((r) => Math.min(75, r[i].length)))),
      );
      const sum = weights.reduce((a, v) => a + v, 0);
      const sizes = weights.map((v) => inner * (0.38 / n + (0.62 * v) / sum));
      const cellFont = compact ? 14 : n >= 5 ? 14 : 16;
      const lineHeight = cellFont + 5;
      const stack = compact && (n >= 3 || sizes.some((w) => w < 112));
      for (const [r, row] of b.rows.entries()) {
        if (stack) {
          if (!r && b.rows.length > 1) continue;
          const items = row.map((t, i) => {
            const key = wrap(m, heads[i], 108, 13, true);
            const value = wrap(m, t, inner - 144, 14);
            return {
              key,
              value,
              h: Math.max(key.length, value.length) * 19 + 5,
            };
          });
          const h = items.reduce((a, v) => a + v.h, 16);
          rect(pad, y, inner, h, r % 2 ? "#eaf3fb" : "#f4f7fa");
          y += 8;
          for (const item of items) {
            label(item.key, pad + 10, y, 13, 19, blue, true);
            label(item.value, pad + 130, y, 14, 19);
            y += item.h;
          }
          y += 10;
          continue;
        }
        const lines = row.map((t, i) =>
          wrap(m, t, sizes[i] - 16, cellFont, r === 0 || i === 0),
        );
        const h = Math.max(1, ...lines.map((t) => t.length)) * lineHeight + 17;
        rect(pad, y, inner, h, !r ? navy : r % 2 ? "#edf3f8" : "#f8fafc");
        let x = pad;
        for (const [i, t] of lines.entries()) {
          if (i) rect(x, y, 1, h, r ? "#dce5ee" : "#365371");
          label(
            t,
            x + 8,
            y + 7,
            cellFont,
            lineHeight,
            r === 0 ? "#fff" : ink,
            r === 0 || i === 0,
          );
          x += sizes[i];
        }
        y += h + 1;
      }
      y += 16;
    } else if (
      b.kind === "note" ||
      b.kind === "warning" ||
      b.kind === "quote"
    ) {
      const warn = b.kind === "warning";
      const sz = compact ? 16 : 18,
        lineH = sz + 9;
      const title = wrap(m, "title" in b ? b.title : "", inner - 38, sz, true);
      const lines = wrap(m, b.text, inner - 38, sz);
      const h =
        (lines.length + title.length) * lineH + 31 + (title.length ? 5 : 0);
      rect(pad, y, inner, h, warn ? "#fff6dc" : "#ecf5fc");
      rect(pad, y, 4, h, warn ? gold : "#3680c0");
      label(title, pad + 19, y + 14, sz, lineH, navy, true);
      label(
        lines,
        pad + 19,
        y + 14 + title.length * lineH + (title.length ? 5 : 0),
        sz,
        lineH,
      );
      y += h + 17;
    } else {
      const bold = b.kind === "heading" || b.kind === "lead",
        small = b.kind === "small";
      const sz =
        (compact ? 17 : 19) + (b.kind === "heading" ? 3 : small ? -3 : 0);
      const lineH = sz + (compact ? 9 : 11);
      const indent = b.kind === "item" ? 12 : 0;
      const lines = wrap(m, b.text, inner - indent, sz, bold);
      label(
        lines,
        pad + indent,
        y,
        sz,
        lineH,
        small ? secondary : bold ? navy : ink,
        bold,
      );
      y += lines.length * lineH + (b.kind === "heading" || indent ? 8 : 16);
    }
  }
  return { width: W, height: Math.ceil(y + 48), pad, ops };
}
export async function renderPage(
  page: Page,
  compact: boolean,
  mark: string,
  num: number,
  total: number,
) {
  const { width: W, height: H, pad, ops } = layout(page, compact);
  if (W * H > 3_200_000 || H > 7800) throw Error("Dimensões inválidas.");
  const canvas = createCanvas(W * 2, H * 2);
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);
  for (const draw of ops) await draw(c);
  c.fillStyle = "rgba(36,70,98,.066)";
  c.font = font(compact ? 16 : 20, true);
  c.textAlign = "center";
  for (let y = 130; y < H - 35; y += 225) {
    c.save();
    c.translate(W / 2, y);
    c.rotate(-0.29);
    c.fillText("EPREST   /   " + mark, 0, 0);
    c.restore();
  }
  c.fillStyle = "#d5e1ec";
  c.fillRect(pad, H - 43, W - pad * 2, 1);
  c.fillStyle = secondary;
  c.font = font(12, true);
  c.textAlign = "left";
  c.fillText("EPREST    /    " + mark, pad, H - 18);
  c.textAlign = "right";
  c.fillText(num + "  /  " + total, W - pad, H - 18);
  return canvas.encode("webp", 90);
}
