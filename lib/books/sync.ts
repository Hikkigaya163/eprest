import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ensure, events, digest, type Q } from "../db";
import {
  checkCourse,
  courseSchema,
  emptyLesson,
  type Content,
  type Lesson,
  type User,
} from "../model";
import { collections } from "./manage";
import type { Collection, Section } from "./drive";
import type { Chapter } from "./format";

type Diff = {
  added: string[];
  changed: string[];
  removed: string[];
  reordered: boolean;
};
export type Preview = {
  id: string;
  title: string;
  revision: number;
  stamp: string;
  legacy: boolean;
  enrolled: number;
  completed: number;
  draft: boolean;
  published: boolean;
  issue: string;
  studentIssue: string;
  diff: Diff;
  pending: boolean;
};
const settings = {
  id: z.string().uuid(),
  revision: z.number().int().positive(),
};
const input = z.discriminatedUnion("op", [
  z.object({ op: z.literal("plan"), ...settings }).strict(),
  z
    .object({
      op: z.literal("apply"),
      ...settings,
      includeEnrolled: z.boolean(),
      targets: z
        .array(
          z
            .object({
              id: z.string().min(1).max(80),
              stamp: z.string().length(64),
            })
            .strict(),
        )
        .min(1)
        .max(300),
    })
    .strict(),
]);
function entries(modules: Section[]) {
  return modules.flatMap((m) =>
    m.items.map((i) => ({
      moduleId: m.id,
      module: m.name,
      title: i.title,
      book: i.book,
      slot: i.slot || i.book,
    })),
  );
}
type Result = {
  content: Content;
  diff: Diff;
  legacy: boolean;
  issue: string;
  pending: boolean;
  pairs: { lesson: string; from: string; to: string }[];
};
export function mergeCollection(
  original: Content,
  c: Collection,
  previous: Section[],
  enrolled: boolean,
  draft = false,
): Result | undefined {
  const content = structuredClone(original);
  const list = entries(c.modules);
  const diff: Diff = { added: [], changed: [], removed: [], reordered: false };
  const owned = (l: Lesson) =>
    l.origin?.collection === c.id && !l.origin?.local;
  const legacy = !content.lessons.some(owned);
  if (legacy) {
    // A v5.2 não registrava a origem. Só sugerir conjuntos completos e sem ambiguidade.
    const baseline = entries(previous);
    if (!baseline.length) return;
    for (const b of baseline) {
      const found = content.lessons.filter((l) => l.book === b.book);
      if (found.length !== 1 || found[0].origin) return;
      const { book, ...meta } = b;
      found[0].origin = { ...meta, revision: 1, collection: c.id };
    }
  }
  const before = content.lessons.filter(owned);
  const bySlot = new Map(before.map((l) => [l.origin!.slot, l]));
  let issue =
    bySlot.size !== before.length
      ? "A coleção tem aulas repetidas neste curso. Revise os vínculos."
      : "";
  const pairs: Result["pairs"] = [];
  const modules = new Map<string, Set<string>>();
  const sequence: Lesson[] = [];
  const extras = content.lessons.filter((l) => !owned(l));
  for (const item of list) {
    const { book, ...meta } = item;
    const origin = { ...meta, collection: c.id, revision: c.revision };
    if (
      extras.some(
        (l) => l.origin?.collection === c.id && l.origin.slot === item.slot,
      )
    )
      continue;
    const old =
      bySlot.get(item.slot) ??
      before.find(
        (l) => l.book === book && !list.some((x) => x.slot === l.origin!.slot),
      );
    if (!old) {
      if (extras.some((l) => l.book === book)) {
        // Uma aula local ou de outra coleção nunca muda de proprietário automaticamente.
        continue;
      }
      sequence.push({
        ...emptyLesson(randomUUID(), item.module),
        title: item.title,
        book,
        origin,
        required: !enrolled,
      });
      diff.added.push(item.title);
      continue;
    }
    if (extras.some((l) => l.book === book) && old.book !== book)
      issue = "A nova edição já está em uma aula avulsa. Revise o curso.";
    const next = {
      ...old,
      book,
      origin,
      title: old.title === old.origin!.title ? item.title : old.title,
      module: old.module === old.origin!.module ? item.module : old.module,
    };
    if (
      old.book !== book ||
      old.title !== next.title ||
      old.module !== next.module
    )
      diff.changed.push(
        (old.title === next.title
          ? next.title
          : old.title + " → " + next.title) +
          " · " +
          next.module +
          (old.book !== book ? " · Nova edição" : ""),
      );
    if (old.book && old.book !== book)
      pairs.push({ lesson: old.id, from: old.book, to: book });
    if (old.required) {
      const names = modules.get(old.module) || new Set<string>();
      names.add(next.module);
      modules.set(old.module, names);
    }
    sequence.push(next);
  }
  const existing = new Set(sequence.map((l) => l.id));
  diff.reordered =
    before
      .filter((l) => existing.has(l.id))
      .map((l) => l.id)
      .join(",") !==
    sequence
      .filter((l) => before.some((x) => x.id === l.id))
      .map((l) => l.id)
      .join(",");
  // Preservar os espaços das aulas manuais quando a sequência do Drive muda.
  const lessons: Lesson[] = [];
  let cursor = 0,
    remaining = before.length;
  for (const l of content.lessons) {
    if (!owned(l)) {
      lessons.push(l);
      continue;
    }
    if (!existing.has(l.id)) {
      if (!l.origin?.retired) diff.removed.push(l.title);
      if (enrolled || l.video || l.body.trim() || l.pdf || l.vtt) {
        const { origin, ...local } = l;
        const module = c.modules.find((m) => m.id === origin?.moduleId);
        if (module && origin?.module === local.module)
          local.module = module.name;
        lessons.push({
          ...local,
          origin: {
            ...origin!,
            module: module?.name || origin!.module,
            revision: c.revision,
            retired: true,
          },
        });
      }
    } else if (cursor < sequence.length) lessons.push(sequence[cursor++]);
    if (--remaining === 0) lessons.push(...sequence.slice(cursor));
  }
  content.lessons = lessons;
  for (const exam of content.exams) {
    if (!exam.module) continue;
    const mappings = new Set(
      before
        .filter(
          (l) =>
            l.required &&
            l.module === exam.module &&
            l.module === l.origin?.module,
        )
        .map((l) => c.modules.find((m) => m.id === l.origin!.moduleId)?.name)
        .filter((n): n is string => !!n),
    );
    const renamed = mappings.size === 1 ? Array.from(mappings)[0] : undefined;
    if (
      renamed &&
      renamed !== exam.module &&
      lessons.some((l) => l.module === renamed && l.required)
    ) {
      if (extras.some((l) => l.required && l.module === exam.module))
        issue =
          "Revise o módulo da prova “" +
          exam.title +
          "”. Há aulas avulsas no módulo anterior.";
      else exam.module = renamed;
      continue;
    }
    if (lessons.some((l) => l.module === exam.module && l.required)) continue;
    const changes = modules.get(exam.module);
    if (changes?.size === 1) exam.module = Array.from(changes)[0];
    else if (changes || before.some((l) => l.module === exam.module))
      issue =
        "Revise o módulo da prova “" + exam.title + "” antes de atualizar.";
  }
  const pending =
    legacy ||
    !!(
      diff.added.length ||
      diff.changed.length ||
      diff.removed.length ||
      diff.reordered
    ) ||
    before.some((l) => l.origin!.revision !== c.revision);
  if (!courseSchema.safeParse(content).success)
    issue = "Revise o curso e o limite de 240 aulas.";
  else if (!draft && !issue) issue = checkCourse(content);
  return { content, diff, legacy, issue, pending, pairs };
}

type CourseRow = {
  id: string;
  version: number;
  revision: number;
  draft: Content | null;
  published: Content | null;
  legacy_version: number | null;
  legacy_revision: number | null;
};
type Group = { version: number; ids: string[]; result: Result };
async function plan(
  q: Q,
  row: CourseRow,
  c: Collection,
  baseline: Section[],
  lock: boolean,
) {
  const eligible = (v: number) =>
    row.legacy_version !== null && v <= row.legacy_version ? baseline : [];
  const draft =
    row.draft &&
    mergeCollection(
      row.draft,
      c,
      row.legacy_revision === row.revision ? baseline : [],
      false,
      true,
    );
  const pub =
    row.published &&
    mergeCollection(row.published, c, eligible(row.version), false);
  const members = await q<{ id: string; version: number; completed: boolean }>(
    "select id,version,completed is not null as completed from enrollments where cid=$1 and status<>'declined' order by id" +
      (lock ? " for update" : ""),
    [row.id],
  );
  const versions = [
    ...new Set(members.filter((m) => !m.completed).map((m) => m.version)),
  ];
  const groups: Group[] = [];
  if (versions.length) {
    for (const v of await q<{ version: number; content: Content }>(
      "select version,content from versions where cid=$1 and version=any($2::int[]) order by version",
      [row.id, versions],
    )) {
      const result = mergeCollection(v.content, c, eligible(v.version), true);
      if (result?.pending)
        groups.push({
          version: v.version,
          ids: members
            .filter((m) => m.version === v.version && !m.completed)
            .map((m) => m.id),
          result,
        });
    }
  }
  const results = [pub, draft, ...groups.map((g) => g.result)].filter(
    (r): r is Result => !!r,
  );
  if (!results.length) return;
  const details = results.filter((r) => r.pending);
  const unique = (k: "added" | "changed" | "removed") => [
    ...new Set(details.flatMap((r) => r.diff[k])),
  ];
  const preview: Preview = {
    id: row.id,
    title: (row.published || row.draft)!.title,
    revision: row.revision,
    stamp: digest(
      JSON.stringify([
        c.id,
        c.revision,
        row.id,
        row.revision,
        members.map((m) => [m.id, m.version, m.completed]),
      ]),
    ),
    legacy: results.some((r) => r.legacy),
    enrolled: groups.reduce((n, g) => n + g.ids.length, 0),
    completed: members.filter((m) => m.completed).length,
    draft: !!draft?.pending,
    published: !!pub?.pending,
    issue: (pub?.pending && pub.issue) || (draft?.pending && draft.issue) || "",
    studentIssue: groups.find((g) => g.result.issue)?.result.issue || "",
    pending: !!details.length,
    diff: {
      added: unique("added"),
      changed: unique("changed"),
      removed: unique("removed"),
      reordered: details.some((r) => r.diff.reordered),
    },
  };
  return { preview, groups, pub, draft };
}

export function pageFor(
  old: Chapter[],
  next: Chapter[],
  total: number,
  position: number,
) {
  const i = Math.max(
    0,
    old.findLastIndex((ch) => ch.start <= position),
  );
  const match = next.findIndex((ch) => ch.name === old[i]?.name);
  const j = match < 0 ? Math.min(i, next.length - 1) : match;
  return Math.max(
    1,
    Math.min(
      next[j].start + Math.max(0, position - old[i].start),
      (next[j + 1]?.start || total + 1) - 1,
    ),
  );
}
async function updatePlaces(q: Q, g: Group) {
  for (const p of g.result.pairs) {
    const rows = await q<{
      id: string;
      chapters: Chapter[];
      page_count: number;
    }>("select id,chapters,page_count from booklets where id=any($1::text[])", [
      [p.from, p.to],
    ]);
    const old = rows.find((x) => x.id === p.from)!,
      next = rows.find((x) => x.id === p.to)!;
    const positions = await q(
      "select enrollment,num from reading_places where enrollment=any($1::text[]) and lesson=$2 and book=$3",
      [g.ids, p.lesson, p.from],
    );
    if (positions.length)
      await q(
        `insert into reading_places(enrollment,lesson,book,num)
    select enrollment,$1,$2,num from jsonb_to_recordset($3::jsonb) as t(enrollment text,num int)
    on conflict(enrollment,lesson,book) do update set num=excluded.num`,
        [
          p.lesson,
          p.to,
          JSON.stringify(
            positions.map(({ enrollment, num }) => ({
              enrollment,
              num: pageFor(old.chapters, next.chapters, next.page_count, num),
            })),
          ),
        ],
      );
    await q(
      "delete from reading_access where enrollment=any($1::text[]) and lesson=$2",
      [g.ids, p.lesson],
    );
  }
}
export async function syncDrive(q: Q, user: User, body: unknown) {
  ensure(user.role === "owner" || user.role === "admin");
  const p = input.parse(body);
  const [s] = await q(
    "select revision from drive_collections where id=$1 and not archived for share",
    [p.id],
  );
  const stale = "Os dados mudaram. Reabra a prévia antes de confirmar.";
  ensure(s?.revision === p.revision, stale, 409);
  const [c] = await collections(q, false, p.id);
  const [ref] = await q(
    "select modules from drive_baseline where collection=$1",
    [p.id],
  );
  const apply = p.op === "apply",
    ids = apply ? p.targets.map((t) => t.id) : null;
  const rows = await q<CourseRow>(
    `select c.id,c.version,c.revision,c.draft,v.content as published,l.version as legacy_version,l.revision as legacy_revision
 from courses c left join versions v on v.cid=c.id and v.version=c.version left join legacy_courses l on l.cid=c.id
 where not c.archived and ($1::text[] is null or c.id=any($1::text[])) order by c.id` +
      (apply ? " for update of c" : ""),
    [ids],
  );
  if (ids) ensure(rows.length === ids.length, stale, 409);
  const courses: Preview[] = [];
  let migrated = 0;
  for (const row of rows) {
    const work = await plan(q, row, c, ref?.modules || [], apply);
    if (!apply) {
      if (work) courses.push(work.preview);
      continue;
    }
    ensure(work, stale, 409);
    const { preview: r, groups, pub, draft } = work;
    ensure(
      r.stamp === p.targets.find((t) => t.id === row.id)?.stamp && r.pending,
      stale,
      409,
    );
    ensure(
      !r.issue && (!p.includeEnrolled || !r.studentIssue),
      r.issue || r.studentIssue,
      409,
    );
    ensure(
      r.published || r.draft || (p.includeEnrolled && r.enrolled),
      stale,
      409,
    );
    const [{ n }] = await q(
      "select coalesce(max(version),0) n from versions where cid=$1",
      [row.id],
    );
    let seq = n;
    async function record(content: Content) {
      await q("insert into versions values($1,$2,$3)", [
        row.id,
        ++seq,
        JSON.stringify(content),
      ]);
      return seq;
    }
    // Cada turma conserva o seu plano, avaliações e regras de aprovação.
    if (p.includeEnrolled)
      for (const g of groups) {
        const number = await record(g.result.content);
        await updatePlaces(q, g);
        await q(
          "update enrollments set version=$1 where id=any($2::text[]) and completed is null",
          [number, g.ids],
        );
        migrated += g.ids.length;
      }
    const version = pub?.pending ? await record(pub.content) : row.version;
    await q(
      "update courses set version=$2,draft=$3,revision=revision+1 where id=$1",
      [
        row.id,
        version,
        draft?.pending
          ? JSON.stringify(draft.content)
          : row.draft
            ? JSON.stringify(row.draft)
            : null,
      ],
    );
    await events(
      q,
      user,
      "Sincronizou " +
        c.name +
        " (rev. " +
        c.revision +
        ") • " +
        r.title +
        " • " +
        (p.includeEnrolled ? r.enrolled : 0) +
        " matrícula(s)",
    );
  }
  return apply ? { count: rows.length, migrated } : { courses };
}
