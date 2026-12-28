import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { current, db, ensure, key, digest, type Q } from "@/lib/db";
import type { User } from "@/lib/model";
import { safe, fail, readLimited } from "@/lib/http";
import { throttle } from "@/lib/guards";
import {
  terms,
  type Page,
  type Chapter,
  type Presentation,
} from "@/lib/books/format";

export const runtime = "nodejs";
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const secret = z.string().regex(/^[0-9a-f]{64}$/);
const page = z.number().int().min(1).max(600);
const target = z
  .object({
    action: z.literal("preparar"),
    enrollment: id.optional(),
    lesson: id.optional(),
    preview: z.string().uuid().optional(),
  })
  .strict();
const query = z.discriminatedUnion("action", [
  target,
  z.object({ action: z.literal("iniciar"), ticket: secret }).strict(),
  z.object({ action: z.literal("verificar"), grant: secret }).strict(),
  z.object({ action: z.literal("fechar"), grant: secret }).strict(),
  z
    .object({
      action: z.literal("buscar"),
      grant: secret,
      search: z.string().trim().min(2).max(80),
    })
    .strict(),
  z
    .object({
      action: z.literal("capitulo"),
      grant: secret,
      chapter: z.number().int().min(1).max(120),
    })
    .strict(),
  z.object({ action: z.literal("posicao"), grant: secret, page }).strict(),
]);
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, noarchive, noimageindex",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; sandbox; frame-ancestors 'none'",
};
const json = (body: unknown) => NextResponse.json(body, { headers });
const expired = "Esta abertura expirou. Volte à aula para abrir a apostila.";
async function issue(
  q: Q,
  u: User,
  session: string,
  params: z.infer<typeof target>,
) {
  const { enrollment, lesson, preview } = params;
  let book: string;
  if (u.role === "student") {
    ensure(enrollment && lesson && !preview);
    const [row] = await q(
      `select l->>'book' as book from enrollments e
      join versions v on v.cid=e.cid and v.version=e.version
      cross join lateral jsonb_array_elements(v.content->'lessons') l
      where e.uid=$1 and e.id=$2 and e.status='active' and l->>'id'=$3`,
      [u.id, enrollment, lesson],
    );
    ensure(row?.book, "Acesso à leitura indisponível.", 403);
    book = row.book;
  } else {
    ensure(
      (u.role === "owner" || u.role === "admin") &&
        preview &&
        !enrollment &&
        !lesson,
    );
    book = preview;
  }
  const ticket = key();
  await q("delete from reading_access where expires<=now()");
  const [created] = await q(
    `insert into reading_access(code_hash,session_hash,book,enrollment,lesson,expires)
 select $1,s.token,b.id,$4,$5,least(s.expires,now()+interval '30 seconds') from sessions s,booklets b
 where s.token=$2 and s.expires>now() and b.id=$3 returning true`,
    [digest(ticket), session, book, enrollment ?? null, lesson ?? null],
  );
  ensure(created, expired);
  return { ticket };
}
// Uma autorização serve só à sessão que a criou. Refazer o login gera uma sessão diferente.
async function authorize(q: Q, session: string, grant: string, uid: string) {
  const [a] = await q(
    `select r.book,r.enrollment,r.lesson,v.content->>'title' as course,
   floor(extract(epoch from (least(s.expires,r.expires)-now()))*1000)::int as remaining
   from reading_access r join sessions s on s.token=r.session_hash
   join people p on p.id=s.uid
   left join enrollments e on e.id=r.enrollment and e.uid=s.uid
   left join versions v on v.cid=e.cid and v.version=e.version
   where r.code_hash=$1 and s.token=$2 and s.uid=$3 and r.active and not p.blocked
   and s.expires>now() and r.expires>now()
   and ((r.enrollment is null and p.role in ('admin','owner'))
   or (p.role='student' and e.status='active' and exists (
     select 1 from jsonb_array_elements(v.content->'lessons') l
     where l->>'id'=r.lesson and l->>'book'=r.book )))`,
    [digest(grant), session, uid],
  );
  ensure(a, expired);
  return a as {
    book: string;
    enrollment: string | null;
    lesson: string | null;
    course: string | null;
    remaining: number;
  };
}
export async function POST(req: NextRequest) {
  try {
    safe(req);
    const token = req.cookies.get("eprest")?.value;
    const actor = await current(token);
    ensure(
      actor && token,
      "Sua sessão terminou. Entre novamente pelo portal.",
      401,
    );
    const session = digest(token);
    ensure(
      req.headers.get("content-type")?.split(";")[0] === "application/json",
      "Requisição inválida.",
      415,
    );
    const raw = await readLimited(req, 2048);
    const args = query.parse(
      await new Response(new Uint8Array(raw)).json().catch(() => null),
    );
    const { q, tx } = await db();
    await throttle("reader:" + actor.id, 150);
    if (args.action === "preparar") {
      await throttle("book-open:" + actor.id, 25);
      return json(await issue(q, actor, session, args));
    }
    if (args.action === "iniciar") {
      const grant = key();
      const data = await tx(async (q) => {
        // Troca atômica. Duas abas nunca conseguem consumir a mesma abertura.
        const [updated] = await q(
          `update reading_access r set code_hash=$1,active=true,expires=s.expires
       from sessions s where r.code_hash=$2 and not r.active and r.session_hash=$3 and r.expires>now()
       and s.token=r.session_hash and s.expires>now() returning r.book`,
          [digest(grant), digest(args.ticket), session],
        );
        ensure(updated, expired);
        const a = await authorize(q, session, grant, actor.id);
        const [info] = await q(
          `select b.title,b.page_count as count,b.seq as "order",b.group_name as "group",
       b.chapters,b.presentation-'strong' as presentation,p.data->'cover' as cover,coalesce(r.num,1) as last
       from booklets b join book_pages p on p.book=b.id and p.num=1
       left join reading_places r on r.book=b.id and r.enrollment=$2 and r.lesson=$3 where b.id=$1`,
          [a.book, a.enrollment, a.lesson],
        );
        ensure(info, expired);
        return {
          grant,
          remaining: a.remaining,
          info: {
            ...info,
            course: a.course || "",
            preview: !a.enrollment,
            mark: a.enrollment?.slice(0, 8).toUpperCase() || "PRÉVIA",
          },
        };
      });
      return json(data);
    }
    if (args.action === "fechar") {
      await q(
        "delete from reading_access where session_hash=$1 and code_hash=$2",
        [session, digest(args.grant)],
      );
      return json({ closed: true });
    }
    const a = await authorize(q, session, args.grant, actor.id);
    if (args.action === "verificar") return json({ remaining: a.remaining });
    if (args.action === "buscar") {
      await throttle("search:books:" + actor.id, 30);
      const hits = await q(
        "select num from book_pages where book=$1 and strpos(terms,$2)>0 order by num",
        [a.book, terms(args.search)],
      );
      return json({ hits: hits.map((h) => h.num) });
    }
    if (args.action === "posicao") {
      ensure(a.enrollment && a.lesson);
      const [saved] = await q(
        `insert into reading_places(enrollment,lesson,book,num)
     select $1,$2,book,num from book_pages where book=$3 and num=$4
     on conflict(enrollment,lesson,book) do update set num=excluded.num returning num`,
        [a.enrollment, a.lesson, a.book, args.page],
      );
      ensure(saved, "Posição inválida.", 400);
      return json({ saved: saved.num });
    }
    await throttle("chapter:books:" + actor.id, 45);
    const [b] = await q<{
      chapters: Chapter[];
      presentation: Presentation | null;
      page_count: number;
    }>("select chapters,presentation,page_count from booklets where id=$1", [
      a.book,
    ]);
    const i = args.chapter - 1;
    ensure(b.chapters[i], "Capítulo indisponível.", 404);
    const rows = await q<{ num: number; data: Page }>(
      `select num,data-'cover' as data from book_pages
    where book=$1 and num>=$2 and num<$3 order by num`,
      [
        a.book,
        b.chapters[i].start,
        b.chapters[i + 1]?.start ?? b.page_count + 1,
      ],
    );
    ensure(
      rows.length && rows.every((r) => r.data.chapter === args.chapter),
      "Capítulo indisponível.",
      404,
    );
    return json({
      pages: rows.map(({ num, data }) => ({
        num,
        chapter: data.chapter,
        source: data.source,
        blocks: data.blocks,
      })),
      strong: b.presentation?.strong?.[i] || [],
    });
  } catch (e) {
    return fail(e);
  }
}
