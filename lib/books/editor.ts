import type { Book, Photo, Block, Page, Chapter, Presentation } from "./format";
function cost(b: Block) {
  if (b.kind === "photo") return 590 + b.text.length;
  if (b.kind === "table")
    return (
      120 + b.rows.reduce((n, r) => n + Math.max(58, r.join(" ").length), 0)
    );
  return b.text.length + (b.kind === "heading" ? 85 : "title" in b ? 160 : 52);
}

export function paginate(
  i: number,
  heading: string,
  source: string,
  body: Block[],
  cover?: Photo,
) {
  const pages: Page[] = [];
  let page: Page = { chapter: i + 1, heading, source, blocks: [] };
  if (cover) page.cover = cover;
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
      pages.push(page);
      page = { chapter: i + 1, heading, source, blocks: [] };
      weight = 0;
    }
    page.blocks.push(block);
    weight += cost(block);
  }
  pages.push(page);
  return pages;
}
export type Part = {
  name: string;
  source: string;
  links: Chapter["links"];
  strong: string[];
  blocks: Block[];
};
export type Manuscript = Omit<Presentation, "strong"> & {
  title: string;
  group: string;
  order: number;
  cover?: Photo;
  parts: Part[];
};
export const newPart = (): Part => ({
  name: "",
  source: "",
  links: [],
  strong: [],
  blocks: [{ kind: "text", text: "" }],
});
export const blankBook = (group = "Módulo 01", course = ""): Manuscript => ({
  title: "",
  accent: "",
  group,
  course,
  subtitle: "",
  duration: "",
  sequence: "",
  order: 1,
  parts: [newPart()],
});
export function unpack(book: Book): Manuscript {
  const { presentation: p } = book;
  return {
    ...blankBook(),
    title: book.title,
    group: book.group,
    order: book.order,
    course: p?.course || "",
    accent: p?.accent || "",
    subtitle: p?.subtitle || "",
    duration: p?.duration || "",
    sequence: p?.sequence || "",
    cover: book.pages[0].cover,
    parts: book.chapters.map(({ name, start, links }, i) => ({
      name,
      links,
      source: book.pages[start - 1].source,
      strong: p?.strong?.[i] || [],
      blocks: book.pages
        .filter((page) => page.chapter === i + 1)
        .flatMap((page) => page.blocks),
    })),
  };
}
export function safeLink(value: string) {
  try {
    const url = new URL(value);
    return (
      value.startsWith("https://") &&
      url.protocol === "https:" &&
      !url.password &&
      !url.username
    );
  } catch {
    return false;
  }
}
export function validate(m: Manuscript) {
  if (!m.title.trim() || !m.group.trim())
    return "Preencha o título e o módulo na capa.";
  if (m.accent.trim() && !m.title.trim().endsWith(m.accent.trim()))
    return "O destaque deve ser o trecho final do título. Confira a capa.";
  let photos = 0;
  for (const [index, p] of m.parts.entries()) {
    const label = "Capítulo " + (index + 1) + " · ";
    if (!p.name.trim()) return label + "Dê um nome ao capítulo.";
    if (!p.blocks.length) return label + "Adicione conteúdo.";
    if (p.strong.some((s) => s.length > 159) || p.strong.length > 120)
      return label + "Use até 120 destaques de até 159 caracteres.";
    if (p.links.some((l) => !l.name.trim() || !safeLink(l.url)))
      return label + "Verifique o nome e o endereço HTTPS dos links.";
    for (const [i, b] of p.blocks.entries()) {
      const mark = label + "Bloco " + (i + 1) + " · ";
      if (b.kind === "photo") {
        if (!b.photo.data) return mark + "Escolha uma imagem.";
        photos++;
      } else if (b.kind === "table") {
        if (
          !b.rows[0].some((s) => s.trim()) ||
          b.rows.some((r) => r.length !== b.rows[0].length)
        )
          return mark + "Confira os títulos e as colunas da tabela.";
      } else if (!b.text.trim() && !("title" in b && b.title.trim()))
        return mark + "Preencha ou remova o bloco vazio.";
    }
  }
  if (photos > 48) return "Use até 48 imagens no conteúdo.";
  return "";
}
export function assemble(m: Manuscript): Book {
  const book: Book = {
    title: m.title.trim(),
    group: m.group.trim(),
    order: m.order,
    chapters: [],
    pages: [],
    presentation: {
      course: m.course.trim(),
      accent: m.accent.trim(),
      subtitle: m.subtitle.trim(),
      duration: m.duration.trim(),
      sequence: m.sequence.trim(),
      strong: m.parts.map((p) => [
        ...new Set(p.strong.map((s) => s.trim()).filter(Boolean)),
      ]),
    },
  };
  for (const [i, p] of m.parts.entries()) {
    const name = p.name.trim() || "Capítulo " + (i + 1);
    book.chapters.push({
      name,
      start: book.pages.length + 1,
      links: p.links.filter((l) => safeLink(l.url) && l.name.trim()),
    });
    const blocks: Block[] = [];
    for (const b of p.blocks) {
      if (b.kind === "photo" && !b.photo.data) continue;
      if (
        b.kind === "text" ||
        b.kind === "item" ||
        b.kind === "small" ||
        b.kind === "lead"
      ) {
        for (const para of b.text.split(/\r?\n/).filter((t) => t.trim())) {
          let rest = para.trim();
          while (rest.length > 1250) {
            const space = rest.lastIndexOf(" ", 1250);
            const at = space > 600 ? space : 1250;
            blocks.push({ kind: b.kind, text: rest.slice(0, at) });
            rest = rest.slice(at).trimStart();
          }
          if (rest) blocks.push({ kind: b.kind, text: rest });
        }
      } else blocks.push(b);
    }
    book.pages.push(
      ...paginate(i, name, p.source, blocks, i === 0 ? m.cover : undefined),
    );
  }
  return book;
}
