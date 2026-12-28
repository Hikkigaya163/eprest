import { emptyLesson, type Lesson } from "../model";
import type { BookOption } from "./format";
export const colors = ["blue", "green", "amber", "violet", "rose"] as const;
export type Color = (typeof colors)[number];
export type Entry = { book: string; title: string };
export type Section = { id: string; name: string; items: Entry[] };
export type Collection = {
  id: string;
  name: string;
  color: Color;
  modules: Section[];
  revision: number;
  archived: boolean;
  updated: string;
};
export type DriveData = { collections: Collection[]; books: BookOption[] };
export function countBooks(c: Collection) {
  return c.modules.reduce((sum, m) => sum + m.items.length, 0);
}
export function caption(c: Collection) {
  const n = c.modules.length,
    b = countBooks(c);
  return (
    n +
    (n === 1 ? " módulo" : " módulos") +
    " · " +
    b +
    (b === 1 ? " apostila" : " apostilas")
  );
}
export function nameKey(name: string) {
  return name.trim().replace(/\s+/g, " ").normalize("NFC").toLowerCase();
}
export function bookTitle(b: BookOption) {
  return b.title;
}
export function orderedBooks(list: BookOption[]) {
  return [...list].sort(
    (a, b) =>
      a.group.localeCompare(b.group, "pt-BR", { numeric: true }) ||
      a.order - b.order ||
      a.title.localeCompare(b.title, "pt-BR", { numeric: true }),
  );
}
// Copia a estrutura mantendo os identificadores das edições. Cada aula recebe um ID próprio.
export function appendLessons(
  lessons: Lesson[],
  modules: Pick<Section, "name" | "items">[],
  newId = () => crypto.randomUUID() as string,
) {
  const seen = new Set(lessons.map((l) => l.book));
  const result = [...lessons];
  for (const m of modules)
    for (const entry of m.items) {
      if (seen.has(entry.book)) continue;
      if (result.length >= 240)
        throw Error(
          "O curso comporta até 240 aulas. Reduza a seleção e tente de novo.",
        );
      seen.add(entry.book);
      result.push({
        ...emptyLesson(newId(), m.name),
        title: entry.title,
        book: entry.book,
      });
    }
  return result;
}
export function addToModules(
  current: Section[],
  books: BookOption[],
  target?: string,
) {
  const modules = structuredClone(current);
  const used = new Set(modules.flatMap((m) => m.items.map((i) => i.book)));
  for (const b of orderedBooks(books)) {
    if (used.has(b.id)) continue;
    let module = target
      ? modules.find((m) => m.id === target)
      : modules.find((m) => nameKey(m.name) === nameKey(b.group));
    if (!module) {
      if (target) throw Error("Módulo não encontrado. Atualize o Drive.");
      module = {
        id: crypto.randomUUID(),
        name: b.group.trim().slice(0, 120) || "Módulo 1",
        items: [],
      };
      modules.push(module);
    }
    module.items.push({ book: b.id, title: bookTitle(b) });
    used.add(b.id);
  }
  return modules;
}
