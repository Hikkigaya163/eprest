import { parse, type DefaultTreeAdapterMap as Tree } from "parse5";
import sharp from "sharp";
import type { Book, Photo, Block, Page } from "./format";

type Node = Tree["node"];
type Element = Tree["element"];
const elements = (n: Node) =>
  "childNodes" in n
    ? n.childNodes.filter((c): c is Element => "tagName" in c)
    : [];
const attr = (n: Element, key: string) =>
  n.attrs.find((a) => a.name === key)?.value || "";
const has = (n: Element, cls: string) =>
  attr(n, "class").split(/\s+/).includes(cls);
const ignore = (n: Element) =>
  [
    "script",
    "style",
    "template",
    "input",
    "button",
    "dialog",
    "noscript",
    "iframe",
    "object",
    "svg",
    "form",
    "nav",
    "audio",
    "video",
    "canvas",
    "embed",
  ].includes(n.tagName) ||
  has(n, "marker") ||
  has(n, "screen") ||
  has(n, "compare-only") ||
  has(n, "pack") ||
  n.attrs.some((a) => a.name === "hidden");
function all(node: Node, tag: string): Element[] {
  const found: Element[] = [],
    stack = elements(node).reverse();
  while (stack.length) {
    const el = stack.pop()!;
    if (el.tagName === tag) found.push(el);
    for (const x of elements(el).reverse()) stack.push(x);
  }
  return found;
}
function raw(n: Node): string {
  if ("value" in n) return n.value;
  if ("tagName" in n) {
    if (ignore(n)) return "";
    if (n.tagName === "br") return " ";
  }
  if (!("childNodes" in n)) return "";
  return (
    n.childNodes.map(raw).join("") +
    ("tagName" in n && ["p", "li", "div", "h3", "h4", "b"].includes(n.tagName)
      ? " "
      : "")
  );
}
const trim = (t: string) =>
  t
    .replace(/[\s\u0000]+/g, " ")
    .replace(/\s+↗/g, "")
    .trim();
const text = (n?: Node) => (n ? trim(raw(n)) : "");
export class InvalidBook extends Error {}
function check(c: unknown, m: string): asserts c {
  if (!c) throw new InvalidBook(m);
}
const bad =
  "Selecione uma apostila exportada pelo Modelo EPREST, com título e capítulos.";
async function photo(el: Element): Promise<Photo> {
  const src = attr(el, "src");
  const prefix = /^data:image\/(png|webp|jpeg|jpg);base64,/i.exec(src);
  check(
    prefix,
    "Use apenas imagens JPEG, PNG ou WebP incorporadas à apostila.",
  );
  try {
    const pic = sharp(Buffer.from(src.slice(prefix[0].length), "base64"), {
      limitInputPixels: 16000000,
      failOn: "error",
    });
    const meta = await pic.metadata();
    check(
      ["jpeg", "png", "webp"].includes(meta.format || "") &&
        (meta.pages || 1) === 1,
      bad,
    );
    const { data, info } = await pic
      .rotate()
      .resize(1500, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer({ resolveWithObject: true });
    return {
      data: data.toString("base64"),
      width: info.width,
      height: info.height,
    };
  } catch {
    throw new InvalidBook(
      "Uma imagem não pôde ser convertida. Verifique o formato e o limite de 16 megapixels.",
    );
  }
}
function table(el: Element) {
  const rows = all(el, "tr").map((r) =>
    elements(r)
      .filter((c) => c.tagName === "td" || c.tagName === "th")
      .map((c) => {
        check(
          !attr(c, "rowspan") && !attr(c, "colspan"),
          "Use tabelas sem células mescladas.",
        );
        return text(c);
      }),
  );
  const width = rows[0]?.length;
  check(
    width > 0 &&
      width <= 24 &&
      rows.every((r) => r.length === width && r.join(" ").length <= 1200),
    "Confira as colunas da tabela e o tamanho das células.",
  );
  const blocks: Block[] = [];
  // Para matrizes largas, repetir as duas colunas identificadoras em cada faixa.
  const bands =
    width <= 6
      ? [rows]
      : Array.from({ length: Math.ceil((width - 2) / 4) }, (_, i) =>
          rows.map((r) => [...r.slice(0, 2), ...r.slice(2 + 4 * i, 6 + 4 * i)]),
        );
  for (const grid of bands) {
    const [head, ...body] = grid;
    check(head.join("").length <= 240, "Reduza os títulos das colunas.");
    let group = [head],
      size = 0;
    for (const row of body) {
      const cost = row.join(" ").length + Math.max(0, width - 3) * 18;
      if (group.length > 1 && (size + cost > 850 || group.length >= 14)) {
        blocks.push({ kind: "table", rows: group });
        group = [head];
        size = 0;
      }
      group.push(row);
      size += cost;
    }
    blocks.push({ kind: "table", rows: group });
  }
  return blocks;
}
async function blocks(root: Element): Promise<Block[]> {
  const out: Block[] = [];
  async function visit(n: Element) {
    const tag = n.tagName;
    if (ignore(n) || tag === "h2") return;
    if (tag === "table") {
      out.push(...table(n));
      return;
    }
    if (tag === "img" || tag === "figure") {
      const img = tag === "img" ? n : all(n, "img")[0];
      check(img, "Figura sem imagem.");
      const caption = text(all(n, "figcaption")[0]) || attr(img, "alt");
      check(caption.length < 600, "Reduza a legenda da imagem.");
      out.push({ kind: "photo", photo: await photo(img), text: caption });
      return;
    }
    if (tag === "aside") {
      const title = elements(n).find((t) => t.tagName === "b");
      const body = trim(
        n.childNodes
          .filter((t) => t !== title)
          .map(raw)
          .join(" "),
      );
      check(
        body.length <= 1600 && text(title).length <= 160,
        "Reduza o texto do aviso.",
      );
      if (body || title)
        out.push({
          kind: has(n, "warning") ? "warning" : "note",
          title: text(title),
          text: body,
        });
      return;
    }
    if (tag === "ol" || tag === "ul") {
      for (const [i, li] of elements(n).entries()) {
        check(
          text(li).length <= 1600,
          "Reduza cada item da lista a 1.600 caracteres.",
        );
        out.push({
          kind: "item",
          text: (tag === "ol" ? String(i + 1) + ".  " : "•  ") + text(li),
        });
      }
      return;
    }
    if (["p", "blockquote", "h3", "h4", "b", "a"].includes(tag)) {
      let s = text(n);
      const kind =
        tag === "blockquote"
          ? "quote"
          : tag !== "p"
            ? "heading"
            : has(n, "lead")
              ? "lead"
              : has(n, "small")
                ? "small"
                : "text";
      while (s) {
        const cut =
          s.length <= 950 ? s.length : Math.max(520, s.lastIndexOf(" ", 950));
        out.push({ kind, text: s.slice(0, cut) });
        s = s.slice(cut).trim();
      }
      return;
    }
    for (const sub of elements(n)) await visit(sub);
  }
  for (const node of elements(root)) await visit(node);
  return out;
}
function cost(b: Block) {
  if (b.kind === "photo") return 590 + b.text.length;
  if (b.kind === "table")
    return (
      120 + b.rows.reduce((n, r) => n + Math.max(58, r.join(" ").length), 0)
    );
  return b.text.length + (b.kind === "heading" ? 85 : "title" in b ? 160 : 52);
}
export async function parseBook(bytes: Uint8Array): Promise<Book> {
  let html: string;
  try {
    html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new InvalidBook("Salve o HTML em UTF-8.");
  }
  check(
    !html.includes("\0") &&
      /<article\b/i.test(html) &&
      /<section\b/i.test(html),
    bad,
  );
  const doc = parse(html, { scriptingEnabled: false });
  const reader = all(doc, "article").find((el) => attr(el, "id") === "reader");
  check(reader, bad);
  const stack: [Node, number][] = [[doc, 0]];
  let total = 0;
  while (stack.length) {
    const [n, d] = stack.pop()!;
    check(
      d <= 48 && ++total <= 36000,
      "A estrutura da apostila é muito complexa.",
    );
    for (const el of elements(n)) stack.push([el, d + 1]);
  }
  const sections = elements(reader).filter(
    (el) => el.tagName === "section" && has(el, "chapter"),
  );
  const title = text(all(doc, "h1")[0]);
  check(
    title.length &&
      title.length <= 150 &&
      sections.length &&
      sections.length <= 120,
    bad,
  );
  const label =
    text(all(doc, "span").find((t) => has(t, "single"))).match(
      /Módulo\s+\d+/i,
    )?.[0] || "Módulo 1";
  const number = Number(
    text(all(doc, "span").find((t) => has(t, "paper"))).match(
      /Apostila\s+(\d+)/i,
    )?.[1] || 0,
  );
  const book: Book = {
    title,
    group: label.slice(0, 40),
    order:
      Number.isInteger(number) && number >= 0 && number <= 99999 ? number : 0,
    pages: [],
    chapters: [],
  };
  const cover = all(doc, "img").find((el) => has(el, "cover"));
  check(
    all(reader, "img").length <= 48,
    "Use no máximo 48 imagens por apostila.",
  );
  const credits = elements(reader).find((el) => el.tagName === "footer");
  for (const [i, section] of sections.entries()) {
    const heading = text(elements(section).find((el) => el.tagName === "h2"));
    check(
      heading && heading.length <= 180,
      "Confira o título do capítulo " + (i + 1) + ".",
    );
    const marker = elements(section).find((el) => has(el, "marker"));
    const source = marker ? text(elements(marker)[1]).slice(0, 100) : "";
    const body = await blocks(section);
    check(
      body.length,
      "Capítulo sem conteúdo de leitura compatível • " + (i + 1),
    );
    const last = i === sections.length - 1;
    if (last && credits) body.push(...(await blocks(credits)));
    const links = new Map<string, string>();
    for (const el of [
      ...all(section, "a"),
      ...(last && credits ? all(credits, "a") : []),
    ]) {
      const href = attr(el, "href");
      if (
        href.length > 1200 ||
        !href.startsWith("https://") ||
        !URL.canParse(href)
      )
        continue;
      const url = new URL(href);
      if (!url.username && !url.password && links.size < 30)
        links.set(url.href, text(el).slice(0, 130) || url.hostname);
    }
    book.chapters.push({
      name: heading,
      start: book.pages.length + 1,
      links: Array.from(links, ([url, name]) => ({ url, name })),
    });
    let page: Page = { chapter: i + 1, heading, source, blocks: [] };
    if (i === 0 && cover) page.cover = await photo(cover);
    let weight = page.cover ? 180 : 0;
    for (const [j, block] of body.entries()) {
      const extra =
        block.kind === "heading" && body[j + 1]
          ? Math.min(550, cost(body[j + 1]))
          : 0;
      if (
        page.blocks.length &&
        weight + cost(block) + extra > 1430 &&
        page.blocks.at(-1)?.kind !== "heading"
      ) {
        book.pages.push(page);
        page = { chapter: i + 1, heading, source, blocks: [] };
        weight = 0;
      }
      page.blocks.push(block);
      weight += cost(block);
    }
    book.pages.push(page);
  }
  check(
    book.pages.length <= 600 && JSON.stringify(book).length <= 12_000_000,
    "Divida o material em apostilas menores.",
  );
  const header = all(doc, "h1")[0];
  const paper = text(all(doc, "span").find((el) => has(el, "paper")));
  const numberSpan = all(doc, "span").find(
    (el) =>
      has(el, "screen") &&
      /Apostila/i.test(trim(el.childNodes.map(raw).join(""))),
  );
  const stats = text(all(doc, "div").find((el) => has(el, "stats")));
  book.presentation = {
    subtitle: text(all(doc, "p").find((el) => has(el, "subtitle"))).slice(
      0,
      420,
    ),
    accent: text(all(header, "em")[0]).slice(0, 150),
    course: paper.split("/")[1]?.trim().slice(0, 80) || "",
    sequence: numberSpan
      ? trim(numberSpan.childNodes.map(raw).join("")).slice(0, 46)
      : "",
    duration: stats.match(/\d+\s*min[^|]*/i)?.[0].slice(0, 55) || "",
    strong: sections.map((s) =>
      Array.from(
        new Set(
          all(s, "strong")
            .map(text)
            .filter((t) => t.length > 1 && t.length < 160),
        ),
      ).slice(0, 120),
    ),
  };
  return book;
}
