import assert from "node:assert/strict";
import sharp from "sharp";
import type { Q } from "../lib/db";
import { insertBook } from "../lib/books/store";
import type { Book, BookOption } from "../lib/books/format";

// Dados sintéticos gerados somente nos bancos temporários dos testes.
export async function sample(q: Q, id: string, group: string, order: number) {
  const image = await sharp({
    create: { width: 32, height: 24, channels: 3, background: "#315d81" },
  })
    .webp()
    .toBuffer();
  const cover = { data: image.toString("base64"), width: 32, height: 24 };
  const book: Book = {
    title: "Teste " + id,
    group,
    order,
    presentation: {
      course: "Laboratório",
      accent: "",
      subtitle: "Prévia de teste",
      duration: "",
      sequence: "",
      strong: [["Sequência"], []],
    },
    chapters: [
      {
        name: "Início",
        start: 1,
        links: [{ name: "Exemplo", url: "https://example.org/" }],
      },
      { name: "Fim", start: 2, links: [] },
    ],
    pages: [
      {
        chapter: 1,
        heading: "Início",
        source: "",
        cover,
        blocks: [
          { kind: "text", text: "Sequência reservada " + id },
          { kind: "note", title: "Nota", text: "Teste de formatação" },
          {
            kind: "table",
            rows: [
              ["Campo", "Valor"],
              ["A", "B"],
            ],
          },
        ],
      },
      {
        chapter: 2,
        heading: "Fim",
        source: "",
        blocks: [
          { kind: "photo", photo: cover, text: "Figura de teste" },
          { kind: "text", text: "Fim do teste" },
        ],
      },
    ],
  };
  return insertBook(q, book);
}

export async function sampleDrive(q: Q, user: import("../lib/model").User) {
  const { driveAction } = await import("../lib/books/manage");
  const { addToModules } = await import("../lib/books/drive");
  const read = () => driveAction(q, user, { op: "list" });
  assert.deepEqual(await read(), { collections: [], books: [] });
  for (const [name, sizes] of [
    ["Alfa", [2, 1]],
    ["Beta", [3]],
    ["Gama", [2]],
  ] as const) {
    const created = await driveAction(q, user, {
      op: "create",
      name,
      color: "blue",
    });
    assert.ok(created.collection);
    const books: BookOption[] = [];
    for (const [i, size] of sizes.entries()) {
      const group = name + " " + (i + 1);
      for (let seq = 1; seq <= size; seq++)
        books.push(await sample(q, group + "." + seq, group, seq));
    }
    const { id, revision, color } = created.collection;
    await driveAction(q, user, {
      op: "save",
      name,
      color,
      id,
      revision,
      modules: addToModules([], books),
    });
  }
  const result = await read();
  assert.ok(result.collections && result.books);
  return result;
}
