import { randomUUID, createHash } from "node:crypto";
import type { Q } from "../db";
import { indexPage, type Book, type BookOption } from "./format";

const fields =
  'id,title,group_name as "group",seq as "order",page_count as count';
export async function options(q: Q) {
  return q<BookOption>(
    "select " +
      fields +
      " from booklets order by created desc,group_name,seq,title",
  );
}
function edition(book: Book) {
  return createHash("sha256")
    .update(JSON.stringify({ ...book, group: book.group.split(" · ")[0] }))
    .digest("hex");
}
// Esta operação ocorre na mesma transação das respectivas páginas.
export async function insertBook(q: Q, book: Book) {
  const fingerprint = edition(book);
  const [created] = await q<BookOption>(
    "insert into booklets (id,fingerprint,title,group_name,seq,chapters,page_count,presentation) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(fingerprint) do nothing returning " +
      fields,
    [
      randomUUID(),
      fingerprint,
      book.title,
      book.group,
      book.order,
      JSON.stringify(book.chapters),
      book.pages.length,
      JSON.stringify(book.presentation ?? null),
    ],
  );
  if (!created) {
    const [existing] = await q<BookOption>(
      "select " + fields + " from booklets where fingerprint=$1",
      [fingerprint],
    );
    return existing;
  }
  for (let start = 0; start < book.pages.length; start += 25) {
    const items = book.pages
      .slice(start, start + 25)
      .map((data, i) => ({ num: start + i + 1, data, terms: indexPage(data) }));
    await q(
      "insert into book_pages(book,num,data,terms) select $1,num,data,terms from jsonb_to_recordset($2::jsonb) as x(num int,data jsonb,terms text)",
      [created.id, JSON.stringify(items)],
    );
  }
  return created;
}
