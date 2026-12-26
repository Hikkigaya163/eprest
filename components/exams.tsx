"use client";
import { useState } from "react";
import {
  Plus,
  CheckCircle2,
  ClipboardList,
  ArrowRight,
  LockKeyhole,
} from "lucide-react";
import {
  type View,
  type Content,
  type Enroll,
  type Attempt,
  type Exam,
  type Question,
  examLink,
  examState,
  historyFor,
  ready,
  tally,
  openLesson,
  normalize,
} from "@/lib/model";
import { api, useJob, show, Field, when, Empty } from "./ui";

const newQuestion = (kind: Question["kind"]): Question => ({
  id: crypto.randomUUID(),
  kind,
  prompt: "",
  options: kind === "choice" ? ["", ""] : [],
});
export function ExamEditor({
  c,
  change,
}: {
  c: Content;
  change: (exams: Exam[]) => void;
}) {
  const modules = [
    ...new Set(
      c.lessons
        .filter((l) => l.required && l.module.trim())
        .map((l) => l.module),
    ),
  ];
  function patch(x: Exam, p: Partial<Exam>) {
    change(c.exams.map((t) => (t.id === x.id ? { ...t, ...p } : t)));
  }
  function edit(x: Exam, q: Question, p: Partial<Question>) {
    patch(x, {
      questions: x.questions.map((t) => (t.id === q.id ? { ...t, ...p } : t)),
    });
  }
  return (
    <div className="stack">
      <div>
        <h2>Provas do curso</h2>
        <p>
          Crie uma prova no final de cada módulo, uma no fim do curso ou combine
          as duas. Todas as provas publicadas contam para a conclusão. Se
          preferir, avance sem adicionar nenhuma.
        </p>
        <small>
          As questões têm o mesmo peso. O sistema corrige as objetivas e a
          equipe avalia as dissertativas. A nota mínima vale para cada prova.
        </small>
      </div>
      {c.access === "group" && (
        <p className="notice warn">
          Para a turma presencial, inclua as aulas obrigatórias em Conteúdo.
          Cada participante solicita acesso individual e a equipe libera a
          matrícula.
        </p>
      )}
      {c.exams.map((x, i) => (
        <details
          className="editlesson"
          key={x.id}
          open={i === c.exams.length - 1}
        >
          <summary>
            {i + 1}. {x.title || "Nova prova"} · {x.module || "Final do curso"}
          </summary>
          <div className="stack">
            <div className="pair">
              <Field label="Título da prova">
                <input
                  maxLength={150}
                  value={x.title}
                  placeholder="Ex. Revisão dos registros"
                  onChange={(e) => patch(x, { title: e.target.value })}
                />
              </Field>
              <Field label="Quando liberar">
                <select
                  value={x.module}
                  onChange={(e) => patch(x, { module: e.target.value })}
                >
                  <option value="">Final do curso</option>
                  {x.module && !modules.includes(x.module) && (
                    <option disabled value={x.module}>
                      Revise o módulo
                    </option>
                  )}
                  {modules.map((m) => (
                    <option key={m} value={m}>
                      Fim do módulo · {m}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {!modules.length && (
              <small>
                Para selecionar um módulo, inclua uma aula obrigatória em
                Conteúdo.
              </small>
            )}
            <div className="pair">
              <Field label="Nota mínima (1 a 100)">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={x.pass || ""}
                  onChange={(e) => patch(x, { pass: Number(e.target.value) })}
                />
              </Field>
              <Field label="Tentativas permitidas">
                <select
                  value={x.limit}
                  onChange={(e) => patch(x, { limit: Number(e.target.value) })}
                >
                  <option value={0}>Ilimitadas</option>
                  {Array.from({ length: 30 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {x.questions.map((q, j) => (
              <section key={q.id} className="question stack">
                <div className="spread">
                  <h3>
                    {j + 1}. {q.kind === "essay" ? "Dissertativa" : "Objetiva"}
                  </h3>
                  <button
                    className="link"
                    onClick={() => {
                      if (confirm("Remover esta questão?"))
                        patch(x, {
                          questions: x.questions.filter((t) => t.id !== q.id),
                        });
                    }}
                  >
                    Remover questão
                  </button>
                </div>
                <Field label="Enunciado">
                  <textarea
                    maxLength={2400}
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => edit(x, q, { prompt: e.target.value })}
                  />
                </Field>
                {q.kind === "choice" ? (
                  <>
                    <b>Marque a alternativa correta</b>
                    {q.options.map((o, n) => (
                      <div className="alternative" key={n}>
                        <input
                          aria-label={"Alternativa correta " + (n + 1)}
                          type="radio"
                          name={x.id + q.id}
                          checked={q.correct === n}
                          onChange={() => edit(x, q, { correct: n })}
                        />
                        <textarea
                          rows={2}
                          maxLength={600}
                          aria-label={"Alternativa " + (n + 1)}
                          placeholder={"Alternativa " + (n + 1)}
                          value={o}
                          onChange={(e) =>
                            edit(x, q, {
                              options: q.options.map((s, k) =>
                                k === n ? e.target.value : s,
                              ),
                            })
                          }
                        />
                        {q.options.length > 2 && (
                          <button
                            aria-label={"Excluir alternativa " + (n + 1)}
                            className="icon"
                            onClick={() =>
                              edit(x, q, {
                                options: q.options.filter((_, k) => k !== n),
                                correct:
                                  q.correct === n || q.correct === undefined
                                    ? undefined
                                    : q.correct > n
                                      ? q.correct - 1
                                      : q.correct,
                              })
                            }
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                    {q.options.length < 8 && (
                      <button
                        className="link"
                        onClick={() =>
                          edit(x, q, { options: [...q.options, ""] })
                        }
                      >
                        + Adicionar alternativa
                      </button>
                    )}
                  </>
                ) : (
                  <Field label="Critérios de correção (opcional, só para a equipe)">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={q.rubric ?? ""}
                      onChange={(e) => edit(x, q, { rubric: e.target.value })}
                    />
                  </Field>
                )}
              </section>
            ))}
            <div className="row">
              {(["choice", "essay"] as const).map((k) => (
                <button
                  key={k}
                  className="btn line"
                  disabled={x.questions.length >= 40}
                  onClick={() =>
                    patch(x, { questions: [...x.questions, newQuestion(k)] })
                  }
                >
                  <Plus />
                  {k === "choice" ? "Questão objetiva" : "Questão dissertativa"}
                </button>
              ))}
            </div>
            <button
              className="link"
              onClick={() => {
                if (
                  confirm(
                    "Excluir a prova e todas as suas questões deste rascunho?",
                  )
                )
                  change(c.exams.filter((t) => t.id !== x.id));
              }}
            >
              Excluir prova
            </button>
          </div>
        </details>
      ))}
      <div>
        <button
          className="btn"
          disabled={c.exams.length >= 60}
          onClick={() =>
            change([
              ...c.exams,
              {
                id: crypto.randomUUID(),
                module: "",
                title: "",
                questions: [],
                pass: 70,
                limit: 0,
              },
            ])
          }
        >
          <Plus />
          Adicionar prova
        </button>
      </div>
    </div>
  );
}

function Info({ x }: { x: Exam }) {
  return (
    <small>
      {x.module ? "Módulo • " + x.module : "Final do curso"} · Mínimo de{" "}
      {x.pass} pontos ·{" "}
      {x.limit
        ? x.limit + " tentativa" + (x.limit > 1 ? "s" : "")
        : "Tentativas ilimitadas"}
    </small>
  );
}
function AttemptDetails({
  a,
  x,
  e,
  staff = false,
}: {
  a: Attempt;
  x: Exam;
  e: Enroll;
  staff?: boolean;
}) {
  const job = useJob();
  const grading = staff && a.score === null && e.status === "active";
  return (
    <details className="editlesson attempt" open={grading || !staff}>
      <summary>
        {staff ? e.person?.name + " · " : ""}Tentativa {a.seq} ·{" "}
        {when(a.created)} ·{" "}
        {a.score === null
          ? "Em correção"
          : a.score + "/100 · " + (a.passed ? "Aprovado" : "Abaixo da média")}
      </summary>
      <form
        className="stack"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!grading) return;
          const d = new FormData(ev.currentTarget);
          const marks = x.questions.map((p, i) =>
            p.kind === "essay" ? Number(d.get("nota" + i)) : null,
          );
          if (confirm("Publicar a nota e o comentário para o aluno?"))
            job.run(async () =>
              show(
                await api("gradeExam", {
                  id: e.id,
                  exam: x.id,
                  attempt: a.id,
                  marks,
                  feedback: d.get("feedback"),
                }),
              ),
            );
        }}
      >
        {staff && (
          <p>
            {e.person?.email} · {e.course.title} · v{e.version} · {x.title} ·
            mínimo {x.pass}/100
          </p>
        )}
        {x.questions.map((p, i) => (
          <div className="question stack" key={p.id}>
            <b>
              {i + 1}. {p.prompt}
            </b>
            <p className="textbody">
              {p.kind === "choice"
                ? p.options[Number(a.answers[i])]
                : a.answers[i]}
            </p>
            {staff && p.rubric && (
              <small>Critérios da equipe • {p.rubric}</small>
            )}
            {grading && p.kind === "essay" ? (
              <Field label="Nota desta resposta (0 a 100)">
                <input
                  type="number"
                  required
                  name={"nota" + i}
                  min={0}
                  max={100}
                />
              </Field>
            ) : (
              <small>
                {a.marks[i] === null
                  ? "Aguardando avaliação"
                  : a.marks[i] + " de 100 pontos"}
              </small>
            )}
          </div>
        ))}
        {a.feedback && (
          <div>
            <b>Comentário da equipe</b>
            <p className="textbody">{a.feedback}</p>
          </div>
        )}
        {staff && a.score === null && !grading && (
          <p>Para corrigir, reative a matrícula.</p>
        )}
        {grading && (
          <>
            <Field label="Comentário para o aluno">
              <textarea name="feedback" required maxLength={3000} rows={3} />
            </Field>
            {job.note}
            <button className="btn" disabled={job.busy}>
              Publicar correção
            </button>
          </>
        )}
      </form>
    </details>
  );
}

function ExamRoom({ e, x }: { e: Enroll; x: Exam }) {
  const job = useJob(),
    list = historyFor(e, x),
    state = examState(e, x);
  const [retry, start] = useState(false);
  const next = e.course.exams.find((t) => t.id !== x.id && ready(e, t));
  return (
    <div className="stack examroom">
      <a href="/portal/provas" className="link">
        Todas as provas
      </a>
      <div>
        <span className="category">{e.course.title}</span>
        <h2>{x.title}</h2>
        <Info x={x} />
      </div>
      {list.length > 0 && (
        <div className="surface panel stack">
          <h3>
            {list[0].score === null
              ? "Respostas enviadas"
              : list[0].score + "/100 · " + state}
          </h3>
          {state === "Em correção" && (
            <p>
              A equipe vai avaliar suas respostas. Volte a esta página para ver
              a nota e os comentários.
            </p>
          )}
          {e.completed && (
            <p className="notice">
              <CheckCircle2 />
              Curso concluído! Seu registro está no Histórico.
            </p>
          )}
          {tally(e).state === "Validação pendente" && (
            <p>A equipe ainda precisa validar a etapa externa.</p>
          )}
          {state === "Tentativas esgotadas" && (
            <p>
              Para conversar com a equipe, abra uma aula e use “Enviar dúvida”.
            </p>
          )}
          <div className="row">
            {e.completed && (
              <a className="btn yellow" href={"/portal/certificados/" + e.id}>
                Solicitar certificado
              </a>
            )}
            {ready(e, x) && !retry && (
              <button className="btn" onClick={() => start(true)}>
                Tentar novamente
              </button>
            )}
            {next && (
              <a className="btn" href={examLink(e, next)}>
                Próxima prova <ArrowRight />
              </a>
            )}
            {tally(e).pct < 100 && (
              <a className="btn" href={openLesson(e)}>
                Continuar curso
              </a>
            )}
            <a
              className="link"
              href={e.completed ? "/portal/historico" : "/portal"}
            >
              {e.completed ? "Ver histórico" : "Meus cursos"}
            </a>
          </div>
        </div>
      )}
      {ready(e, x) && (!list.length || retry) && (
        <form
          className="surface panel stack"
          onSubmit={(ev) => {
            ev.preventDefault();
            const d = new FormData(ev.currentTarget);
            const answers = x.questions.map((p, i) =>
              p.kind === "choice"
                ? Number(d.get("q" + i))
                : String(d.get("q" + i)).trim(),
            );
            if (answers.includes("")) {
              job.setError("Responda a todas as questões.");
              return;
            }
            if (
              confirm(
                "Enviar as respostas da tentativa " + (list.length + 1) + "?",
              )
            )
              job.run(async () =>
                show(
                  await api("submitExam", {
                    id: e.id,
                    exam: x.id,
                    seq: list.length + 1,
                    answers,
                  }),
                ),
              );
          }}
        >
          <h3>Tentativa {list.length + 1}</h3>
          <small>
            Responda a todas as questões. Cada uma tem o mesmo peso.
            {x.questions.some((p) => p.kind === "essay")
              ? " A nota sai após a correção da equipe."
              : " O resultado sai ao enviar."}
          </small>
          {x.questions.map((p, i) => (
            <fieldset className="question stack" key={p.id}>
              <legend>
                {i + 1}. {p.prompt}
              </legend>
              {p.kind === "choice" ? (
                p.options.map((o, j) => (
                  <label key={j} className="option">
                    <input type="radio" name={"q" + i} value={j} required />
                    {o}
                  </label>
                ))
              ) : (
                <Field label="Sua resposta">
                  <textarea required rows={6} maxLength={6000} name={"q" + i} />
                </Field>
              )}
            </fieldset>
          ))}
          {job.note}
          <button className="btn yellow" disabled={job.busy}>
            Enviar prova
          </button>
        </form>
      )}
      {!list.length && !ready(e, x) && (
        <p className="notice warn">{state}. Complete as etapas anteriores.</p>
      )}
      {list.map((a) => (
        <AttemptDetails key={a.id} a={a} e={e} x={x} />
      ))}
      <a className="link" href={openLesson(e)}>
        Voltar às aulas
      </a>
    </div>
  );
}
export function StudentExams({ v }: { v: View }) {
  const list = v.mine.filter(
    (e) => e.status === "active" && e.course.exams.length,
  );
  const current = list.find((e) => e.id === v.path[2]);
  const exam = current?.course.exams.find((x) => x.id === v.path[3]);
  if (exam && current) return <ExamRoom x={exam} e={current} />;
  return (
    <div className="stack">
      <h2>Minhas provas</h2>
      <p>
        Conclua as aulas obrigatórias do módulo para liberar sua prova. A prova
        final abre após as aulas e a aprovação nas provas dos módulos.
      </p>
      {list.map((e) => (
        <section key={e.id} className="surface panel stack">
          <h3>{e.course.title}</h3>
          {[...e.course.exams]
            .sort((a, b) => Number(!a.module) - Number(!b.module))
            .map((x) => {
              const locked = !ready(e, x) && !historyFor(e, x).length;
              return (
                <div className="examrow spread" key={x.id}>
                  <div>
                    <b className="row">
                      {locked ? (
                        <LockKeyhole size={18} />
                      ) : (
                        <ClipboardList size={18} />
                      )}
                      {x.title}
                    </b>
                    <Info x={x} />
                  </div>
                  <div className="row">
                    <small>{examState(e, x)}</small>
                    <a
                      className={locked ? "link" : "btn line"}
                      href={locked ? openLesson(e) : examLink(e, x)}
                    >
                      {locked
                        ? "Ver aulas"
                        : historyFor(e, x).length
                          ? "Ver tentativa"
                          : "Fazer prova"}
                    </a>
                  </div>
                </div>
              );
            })}
        </section>
      ))}
      {!list.length && <Empty>Seus cursos ativos ainda não têm provas.</Empty>}
    </div>
  );
}
export function ExamDesk({ v, search }: { v: View; search: string }) {
  const [history, setHistory] = useState(false);
  const filter = (s: string) => normalize(s).includes(normalize(search));
  const rows = v.all
    .flatMap((e) =>
      e.attempts.flatMap((a) => {
        const x = e.course.exams.find((x) => x.id === a.exam);
        return x &&
          filter(e.course.title + x.title + e.person?.name + e.person?.email)
          ? [{ e, x, a }]
          : [];
      }),
    )
    .sort((r, s) => Date.parse(s.a.created) - Date.parse(r.a.created));
  const pending = rows.filter((t) => t.a.score === null),
    visible = history ? rows.filter((t) => t.a.score !== null) : pending;
  return (
    <div className="stack">
      <div className="tabs">
        <button aria-pressed={!history} onClick={() => setHistory(false)}>
          A corrigir ({pending.length})
        </button>
        <button aria-pressed={history} onClick={() => setHistory(true)}>
          Corrigidas ({rows.length - pending.length})
        </button>
      </div>
      {!visible.length && (
        <Empty>
          {history
            ? "Nenhuma tentativa corrigida nesta lista."
            : "Nenhuma resposta dissertativa aguardando correção nesta lista."}
        </Empty>
      )}
      {visible.map(({ a, x, e }) => (
        <AttemptDetails key={a.id} a={a} e={e} x={x} staff />
      ))}
      <h2>Criar e editar provas</h2>
      <small>
        Ao publicar, a alteração vale para novas matrículas. Os alunos atuais
        seguem na versão original do curso.
      </small>
      <div className="surface rows">
        {v.courses
          .filter((c) => !c.archived && filter(c.title))
          .map((c) => (
            <div className="item" key={c.id}>
              <div className="grow">
                <h3>{c.title}</h3>
                <small>
                  {c.exams.length} {c.exams.length === 1 ? "prova" : "provas"}
                </small>
              </div>
              <a
                className="btn line"
                href={"/admin/cursos/" + c.id + "?provas=1"}
              >
                {c.exams.length ? "Editar provas" : "Criar prova"}
              </a>
            </div>
          ))}
      </div>
    </div>
  );
}
