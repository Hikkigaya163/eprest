import { z } from "zod";
import { ensure, enrolls, events, uid, type Q } from "./db";
import { ready, canFinish, historyFor, type User, type Attempt } from "./model";

const id = z.string().regex(/^[\w-]{1,100}$/);
const points = z.number().int().min(0).max(100);
const answer = z.union([
  z.number().int().min(0).max(7),
  z.string().trim().min(1).max(6000),
]);
function average(marks: (number | null)[]) {
  return marks.includes(null)
    ? null
    : Math.round(
        marks.reduce<number>((sum, m) => sum + (m ?? 0), 0) / marks.length,
      );
}
// O bloqueio da matrícula serializa os envios, a correção e a conclusão.
export async function examAction(q: Q, user: User, b: any, grading: boolean) {
  const [e] = await enrolls(
    q,
    grading ? undefined : user.id,
    id.parse(b.id),
    true,
  );
  ensure(e?.status === "active" && !e.completed, "Matrícula indisponível.");
  const x = e.course.exams.find((x) => x.id === b.exam);
  ensure(x, "Prova não encontrada.", 404);
  let attempt: Attempt;
  if (!grading) {
    ensure(
      ready(e, x),
      "Esta prova ainda não está disponível ou já foi enviada.",
      409,
    );
    const seq = historyFor(e, x).length + 1;
    ensure(
      b.seq === seq,
      "A tentativa já foi registrada. Atualize a página.",
      409,
    );
    const answers = z.array(answer).length(x.questions.length).parse(b.answers);
    const marks = x.questions.map((p, i) => {
      const value = answers[i];
      if (p.kind === "essay") {
        ensure(typeof value === "string", "Escreva a resposta.", 400);
        return null;
      }
      ensure(
        typeof value === "number" && value < p.options.length,
        "Escolha uma alternativa válida.",
        400,
      );
      return value === p.correct ? 100 : 0;
    });
    const score = average(marks),
      passed = score === null ? null : score >= x.pass;
    attempt = {
      id: uid(),
      enrollment: e.id,
      exam: x.id,
      seq,
      answers,
      marks,
      score,
      passed,
      feedback: "",
      created: new Date().toISOString(),
      reviewed: null,
    };
    await q(
      "insert into exam_attempts (id,enrollment,exam,seq,answers,marks,score,passed) values ($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        attempt.id,
        e.id,
        x.id,
        seq,
        JSON.stringify(answers),
        JSON.stringify(marks),
        score,
        passed,
      ],
    );
    e.attempts.unshift(attempt);
  } else {
    const found = e.attempts.find((t) => t.id === b.attempt && t.exam === x.id);
    ensure(
      found && found.score === null,
      "Tentativa já corrigida ou indisponível.",
      409,
    );
    const feedback = z.string().trim().min(1).max(3000).parse(b.feedback);
    const grades = z
      .array(points.nullable())
      .length(x.questions.length)
      .parse(b.marks);
    const marks = found.marks.map((m, i) =>
      m === null ? points.parse(grades[i]) : m,
    );
    const score = average(marks)!;
    attempt = Object.assign(found, {
      score,
      marks,
      passed: score >= x.pass,
      feedback,
    });
    await q(
      "update exam_attempts set marks=$1,score=$2,passed=$3,feedback=$4,reviewer=$5,reviewed=now() where id=$6",
      [
        JSON.stringify(marks),
        score,
        attempt.passed,
        feedback,
        user.id,
        attempt.id,
      ],
    );
  }
  const done = canFinish(e);
  await q(
    "update enrollments set updated=now(),completed=case when $1 then now() else completed end where id=$2",
    [done, e.id],
  );
  await events(
    q,
    user,
    (grading ? "Correção" : "Envio") +
      " • " +
      e.course.title +
      " v" +
      e.version +
      " / " +
      x.title +
      " • " +
      e.person!.name +
      " • tentativa " +
      attempt.seq,
  );
  return { ok: true, complete: done, score: attempt.score };
}
