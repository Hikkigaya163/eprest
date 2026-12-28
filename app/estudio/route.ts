import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { db, current, ensure, Issue, events, type Q } from "@/lib/db";
import { input, safe, fail } from "@/lib/http";
import { throttle } from "@/lib/guards";
import { options, insertBook } from "@/lib/books/store";
import {
  assemble,
  unpack,
  validate,
  type Manuscript,
} from "@/lib/books/editor";
import type { Book, Page, Photo } from "@/lib/books/format";
import { collections, driveAction } from "@/lib/books/manage";
import { addToModules, bookTitle } from "@/lib/books/drive";
export const runtime = "nodejs";
const uid = z.string().uuid(),
  revision = z.number().int().positive();
const image = z
  .object({
    width: z.number().int().min(0).max(4096),
    height: z.number().int().min(0).max(4096),
    data: z
      .string()
      .max(4_000_000)
      .regex(/^[A-Za-z0-9+/]*={0,2}$/),
  })
  .strict();
const text = z.string().max(30000);
const block = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.enum(["text", "item", "lead", "small", "heading", "quote"]),
      text,
    })
    .strict(),
  z
    .object({
      kind: z.enum(["note", "warning"]),
      text,
      title: z.string().max(500),
    })
    .strict(),
  z
    .object({
      kind: z.literal("photo"),
      photo: image,
      text: z.string().max(1000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("table"),
      rows: z
        .array(z.array(z.string().max(2000)).min(1).max(12))
        .min(1)
        .max(80),
    })
    .strict(),
]);
const data = z
  .object({
    title: z.string().max(150),
    group: z.string().max(120),
    order: z.number().int().min(0).max(99999),
    course: z.string().max(100),
    subtitle: z.string().max(420),
    duration: z.string().max(55),
    sequence: z.string().max(46),
    accent: z.string().max(150),
    cover: image.optional(),
    parts: z
      .array(
        z
          .object({
            name: z.string().max(180),
            source: z.string().max(100),
            strong: z.array(z.string().max(159)).max(120),
            links: z
              .array(
                z
                  .object({
                    name: z.string().max(130),
                    url: z.string().max(1200),
                  })
                  .strict(),
              )
              .max(30),
            blocks: z.array(block).max(800),
          })
          .strict(),
      )
      .min(1)
      .max(120),
  })
  .strict();
const draft = z.object({ id: uid, revision }).strict();
const dest = z
  .object({
    id: uid,
    revision,
    module: uid.optional(),
    replace: uid.optional(),
  })
  .strict();
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }).strict(),
  z.object({ action: z.literal("templates") }).strict(),
  z.object({ action: z.literal("book"), id: uid }).strict(),
  z.object({ action: z.literal("open"), id: uid }).strict(),
  z.object({ action: z.literal("delete"), draft }).strict(),
  z
    .object({ action: z.literal("save"), draft: draft.optional(), data })
    .strict(),
  z
    .object({
      action: z.literal("publish"),
      draft: draft.optional(),
      data,
      dest: dest.optional(),
    })
    .strict(),
]);
async function checkPhotos(m: Manuscript) {
  const photos: Photo[] = m.cover ? [m.cover] : [];
  for (const p of m.parts)
    for (const b of p.blocks)
      if (b.kind === "photo" && b.photo.data) photos.push(b.photo);
  ensure(photos.length <= 49, "Limite de 48 imagens e uma capa.", 400);
  for (const photo of photos) {
    try {
      // As imagens do acervo já são WebP. Decodificar e validar sem recompressão sucessiva.
      const file = sharp(Buffer.from(photo.data, "base64"), {
        limitInputPixels: 3_000_000,
        failOn: "error",
      });
      const meta = await file.metadata();
      if (
        meta.format !== "webp" ||
        (meta.pages || 1) !== 1 ||
        meta.width !== photo.width ||
        meta.height !== photo.height
      )
        throw Error();
      await file.raw().toBuffer();
    } catch {
      throw new Issue("Imagem inválida. Selecione-a novamente.");
    }
  }
}
async function book(q: Q, id: string) {
  const [b] = await q<Book>(
    'select title,group_name as "group",seq as "order",chapters,presentation from booklets where id=$1',
    [id],
  );
  ensure(b, "Apostila não encontrada.", 404);
  const pages = await q<{ data: Page }>(
    "select data from book_pages where book=$1 order by num",
    [id],
  );
  return unpack({ ...b, pages: pages.map((x) => x.data) });
}
const conflict =
  "O rascunho foi alterado ou finalizado em outra janela. Salve uma cópia para manter suas mudanças.";
export async function POST(req: NextRequest) {
  try {
    safe(req);
    const user = await current(req.cookies.get("eprest")?.value);
    ensure(user, "Entre de novo no portal.", 401);
    ensure(user.role === "owner" || user.role === "admin");
    await throttle("studio:" + user.id, 80);
    const p = schema.parse(await input(req, 16_000_000));
    if (p.action === "publish" || p.action === "save") {
      if (p.action === "publish") {
        const msg = validate(p.data);
        ensure(!msg, msg, 400);
      }
      await checkPhotos(p.data);
    }
    const { tx } = await db();
    const result = await tx(async (q) => {
      if (p.action === "templates") return { templates: await options(q) };
      if (p.action === "list")
        return {
          drafts: await q(
            "select id,revision,updated,data->>'title' as title from book_drafts order by updated desc",
          ),
        };
      if (p.action === "book") return { data: await book(q, p.id) };
      if (p.action === "open") {
        const [r] = await q(
          "select id,revision,data from book_drafts where id=$1",
          [p.id],
        );
        ensure(r, conflict, 409);
        return r;
      }
      if (p.action === "save") {
        const [r] = p.draft
          ? await q(
              "update book_drafts set data=$1,editor=$2,revision=revision+1,updated=now() where id=$3 and revision=$4 returning id,revision",
              [JSON.stringify(p.data), user.id, p.draft.id, p.draft.revision],
            )
          : await q(
              "insert into book_drafts (id,editor,data) values($1,$2,$3) returning id,revision",
              [randomUUID(), user.id, JSON.stringify(p.data)],
            );
        ensure(r, conflict, 409);
        return r;
      }
      if (p.draft) {
        const [r] = await q(
          "delete from book_drafts where id=$1 and revision=$2 returning id",
          [p.draft.id, p.draft.revision],
        );
        ensure(r, conflict, 409);
      }
      if (p.action === "delete") {
        await events(q, user, "Excluiu rascunho de apostila");
        return { ok: true };
      }
      const item = assemble(p.data);
      ensure(
        item.pages.length <= 600 && JSON.stringify(item).length <= 12_000_000,
        "Divida o material em apostilas menores. Limites de 600 páginas e 12 MB.",
        400,
      );
      const option = await insertBook(q, item);
      let collection;
      if (p.dest) {
        const [c] = await collections(q, false, p.dest.id);
        ensure(
          c && c.revision === p.dest.revision,
          "A coleção mudou. Salve o rascunho e reabra o Drive.",
          409,
        );
        let modules = c.modules;
        if (p.dest.replace) {
          const entry = modules
            .flatMap((m) => m.items)
            .find((i) => i.book === p.dest!.replace);
          ensure(entry, "A apostila saiu da coleção. Reabra o Drive.", 409);
          const [old] = await q("select title from booklets where id=$1", [
            entry.book,
          ]);
          if (entry.title === old.title || entry.title === bookTitle(old))
            entry.title = bookTitle(option);
          entry.book = option.id;
        } else {
          ensure(
            !modules.some((m) => m.items.some((i) => i.book === option.id)),
            "Esta edição já está na coleção.",
            409,
          );
          ensure(
            !p.dest.module || modules.some((m) => m.id === p.dest!.module),
            "Escolha um módulo válido.",
            400,
          );
          modules = addToModules(modules, [option], p.dest.module);
        }
        const res = await driveAction(q, user, {
          op: "save",
          id: c.id,
          revision: c.revision,
          name: c.name,
          color: c.color,
          modules,
        });
        collection = res.collection;
      }
      await events(q, user, "Salvou edição de apostila • " + option.title);
      return { option, collection };
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return fail(e);
  }
}
