// Formato interno. Não contém marcação, estilos, scripts ou caminhos de arquivo.
export type Photo = { data: string; width: number; height: number };
export type Block =
  | {
      kind: "text" | "lead" | "small" | "heading" | "item" | "quote";
      text: string;
    }
  | { kind: "warning" | "note"; title: string; text: string }
  | { kind: "photo"; photo: Photo; text: string }
  | { kind: "table"; rows: string[][] };
export type Page = {
  chapter: number;
  heading: string;
  source: string;
  cover?: Photo;
  blocks: Block[];
};
export type Chapter = {
  name: string;
  start: number;
  links: { name: string; url: string }[];
};
export type Presentation = {
  course: string;
  accent: string;
  subtitle: string;
  duration: string;
  sequence: string;
  strong: string[][];
};
export type Book = {
  presentation?: Presentation;
  title: string;
  group: string;
  order: number;
  chapters: Chapter[];
  pages: Page[];
};
export type BookOption = {
  id: string;
  title: string;
  group: string;
  count: number;
  order: number;
};
export type ReadingTarget =
  { enrollment: string; lesson: string } | { preview: string };
export type ReaderBlockPage = Pick<Page, "chapter" | "blocks" | "source"> & {
  num: number;
};
export type BookInfo = {
  presentation?: Omit<Presentation, "strong">;
  cover?: Photo;
  group: string;
  course: string;
  mark: string;
  preview: boolean;
  order: number;
  title: string;
  count: number;
  chapters: Chapter[];
  last: number;
};
export const terms = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
export function indexPage(p: Page) {
  return terms(
    [
      p.heading,
      ...p.blocks.map((b) =>
        b.kind === "table"
          ? b.rows.flat().join(" ")
          : ("title" in b ? b.title + " " : "") + b.text,
      ),
    ].join(" "),
  );
}
