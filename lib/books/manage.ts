import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ensure, events, Issue, type Q } from "../db";
import type { User } from "../model";
import { options } from "./store";
import {
  colors,
  nameKey,
  type Collection,
  type Color,
  type Section,
} from "./drive";

const id = z.string().uuid();
const meta = { name: z.string().trim().min(1).max(120), color: z.enum(colors) };
const ref = { id, revision: z.number().int().positive() };
const section = z
  .object({
    id,
    name: z.string().trim().min(1).max(120),
    items: z
      .array(
        z
          .object({
            book: id,
            slot: id.optional(),
            title: z.string().trim().min(1).max(150),
          })
          .strict(),
      )
      .max(240),
  })
  .strict();
const request = z.discriminatedUnion("op", [
  z.object({ op: z.literal("list") }).strict(),
  z.object({ op: z.literal("create"), ...meta }).strict(),
  z
    .object({
      op: z.literal("save"),
      ...ref,
      ...meta,
      modules: z.array(section).max(240),
    })
    .strict(),
  z
    .object({ op: z.literal("archive"), ...ref, archived: z.boolean() })
    .strict(),
  z.object({ op: z.literal("select"), ...ref }).strict(),
]);

export async function collections(q: Q, archived = false, only?: string) {
  return q<Collection>(
    `select c.id,c.name,c.color,c.revision,c.archived,c.updated::text as updated,
 coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'items',
   coalesce((select jsonb_agg(jsonb_build_object('book',i.book,'slot',i.slot,'title',i.title) order by i.position)
     from drive_items i where i.collection=c.id and i.module=m.id),'[]'::jsonb))
    order by m.position) from drive_modules m where m.collection=c.id),'[]'::jsonb) as modules
 from drive_collections c where ($1::boolean or not c.archived) and ($2::text is null or c.id=$2)
 order by c.updated desc,c.name`,
    [archived, only ?? null],
  );
}
async function writeModules(q: Q, collection: string, modules: Section[]) {
  const books = modules.flatMap((m) => m.items.map((i) => i.book));
  ensure(
    new Set(modules.flatMap((m) => m.items.map((i) => i.slot || i.book)))
      .size === books.length,
    "Há itens duplicados na coleção.",
    400,
  );
  ensure(books.length <= 240, "A coleção pode ter até 240 apostilas.", 400);
  ensure(
    new Set(books).size === books.length,
    "A apostila já está nesta coleção. Use Mover para trocar de módulo.",
    400,
  );
  ensure(
    new Set(modules.map((m) => nameKey(m.name))).size === modules.length &&
      new Set(modules.map((m) => m.id)).size === modules.length,
    "Use nomes diferentes para os módulos da coleção.",
    400,
  );
  if (books.length) {
    const found = await q(
      "select id from booklets where id=any($1::text[]) for share",
      [books],
    );
    ensure(
      found.length === books.length,
      "Uma apostila não está disponível no acervo.",
      400,
    );
  }
  // A troca inteira ocorre sob o bloqueio da coleção, na mesma transação.
  await q("delete from drive_modules where collection=$1", [collection]);
  if (!modules.length) return;
  await q(
    `insert into drive_modules(collection,id,name,position)
 select $1,id,name,position from jsonb_to_recordset($2::jsonb) as m(id text,name text,position int)`,
    [
      collection,
      JSON.stringify(
        modules.map(({ id, name }, position) => ({ id, name, position })),
      ),
    ],
  );
  if (books.length)
    await q(
      `insert into drive_items(collection,module,book,title,position,slot)
 select $1,module,book,title,position,coalesce(slot,book) from jsonb_to_recordset($2::jsonb) as i(module text,book text,title text,position int,slot text)`,
      [
        collection,
        JSON.stringify(
          modules.flatMap((m) =>
            m.items.map((i, position) => ({ ...i, position, module: m.id })),
          ),
        ),
      ],
    );
}
async function create(q: Q, name: string, color: Color) {
  const key = randomUUID();
  const rows = await q(
    "insert into drive_collections(id,name,name_key,color) values($1,$2,$3,$4) on conflict(name_key) do nothing returning id",
    [key, name, nameKey(name), color],
  );
  ensure(
    rows.length,
    "Já existe uma coleção com esse nome. Confira também as arquivadas.",
    409,
  );
  return key;
}
export async function driveAction(q: Q, user: User, body: unknown) {
  ensure(user.role === "admin" || user.role === "owner");
  const p = request.parse(body);
  if (p.op === "list")
    return { collections: await collections(q), books: await options(q) };
  let key: string;
  if (p.op === "create") key = await create(q, p.name, p.color);
  else {
    key = p.id;
    const [old] = await q(
      "select revision,archived from drive_collections where id=$1 for update",
      [key],
    );
    ensure(old, "Coleção não encontrada.", 404);
    ensure(
      old.revision === p.revision,
      "A coleção mudou em outra janela. Atualize a página e tente novamente.",
      409,
    );
    if (p.op === "archive") {
      ensure(
        old.archived !== p.archived,
        "Atualize o Drive para ver a situação atual.",
        409,
      );
      await q(
        "update drive_collections set archived=$2,revision=revision+1,updated=now() where id=$1",
        [key, p.archived],
      );
    } else {
      ensure(!old.archived, "Esta coleção está arquivada.", 409);
      if (p.op === "select") {
        const [selected] = await collections(q, false, key);
        ensure(
          selected.modules.some((m) => m.items.length),
          "Esta coleção ainda não tem apostilas.",
          400,
        );
        return { collection: selected };
      }
      try {
        await q(
          "update drive_collections set name=$2,name_key=$3,color=$4,revision=revision+1,updated=now() where id=$1",
          [key, p.name, nameKey(p.name), p.color],
        );
      } catch (e) {
        if ((e as { code?: string }).code === "23505")
          throw new Issue(
            "Esse nome já está em uso. Confira as coleções arquivadas.",
            409,
          );
        throw e;
      }
      await writeModules(q, key, p.modules);
    }
  }
  const [item] = await collections(q, true, key);
  const action =
    p.op === "create"
      ? "Criou"
      : p.op === "archive"
        ? p.archived
          ? "Arquivou"
          : "Restaurou"
        : "Atualizou";
  await events(q, user, action + " coleção • " + item.name);
  return { collection: item };
}
