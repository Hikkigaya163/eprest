"use client";
import { BookReader } from "./reader";
import { Certificates, CertificateLink } from "./identity";
import { useState, useEffect, useRef } from "react";
import {
  Check,
  CheckCircle2,
  PlayCircle,
  MessageSquare,
  FileText,
  BookOpen,
} from "lucide-react";
import {
  tally,
  openLesson,
  examLink,
  ready,
  examState,
  nextLesson,
  type View,
  type Enroll,
  type Lesson,
} from "@/lib/model";
import {
  api,
  show,
  useJob,
  Meter,
  Empty,
  Field,
  Select,
  Modal,
  when,
} from "./ui";
import { StudentExams } from "./exams";
import { CourseCard } from "./site";
export function Portal({ v }: { v: View }) {
  const section = v.path[1] || "meus";
  const [status, setStatus] = useState("Todos"),
    job = useJob();
  if (section === "aula") {
    const e = v.mine.find((e) => e.id === v.path[2]);
    const l =
      e?.course.lessons.find((l) => l.id === v.path[3]) || (e && nextLesson(e));
    return e && l && e.status === "active" ? (
      <LessonView e={e} l={l} />
    ) : (
      <Empty>
        <h2>Aula indisponível</h2>
        <a className="link" href="/portal">
          Voltar aos cursos
        </a>
      </Empty>
    );
  }
  const list = v.mine.filter(
    (e) => status === "Todos" || status === tally(e).state,
  );
  const done = v.mine.filter((e) => e.completed);
  return (
    <div className="wrap page workspace">
      <h1>Olá, {v.user!.name.split(" ")[0]}</h1>
      <div className="subnav">
        {[
          ["meus", "Meus cursos"],
          ["provas", "Provas"],
          ["salvos", "Salvos"],
          ["historico", "Histórico"],
          ["certificados", "Certificados"],
          ["pedidos", "Solicitações"],
        ].map(([id, t]) => (
          <a
            href={id === "meus" ? "/portal" : "/portal/" + id}
            className={section === id ? "current" : ""}
            key={id}
          >
            {t}
          </a>
        ))}
      </div>
      {section === "certificados" && <Certificates v={v} />}
      {section === "provas" && <StudentExams v={v} />}
      {section === "meus" && (
        <>
          <div className="spread heading">
            <h2>Meus cursos</h2>
            <Select
              label="Filtrar por progresso"
              options={["Todos", ...new Set(v.mine.map((e) => tally(e).state))]}
              value={status}
              onChange={setStatus}
            />
          </div>
          <div className="cards portalcards">
            {list.map((e) => {
              const c = e.course,
                p = tally(e),
                exam = c.exams.find((x) => ready(e, x));
              return (
                <article className="card" key={e.id}>
                  <div className="photo">
                    <img src={c.cover} alt="" />
                    <span className="mode">{p.state}</span>
                  </div>
                  <div className="cardcopy">
                    <h3>{c.title}</h3>
                    <Meter e={e} />
                    {e.status === "active" && c.exams.length > 0 && (
                      <a
                        className="link"
                        href={exam ? examLink(e, exam) : "/portal/provas"}
                      >
                        {exam
                          ? "Fazer prova • " + exam.title
                          : "Ver provas e notas"}
                      </a>
                    )}
                    {p.state === "Validação pendente" && (
                      <small>
                        Aguardando registro de {c.review ? "avaliação " : ""}
                        {c.practical ? "prática" : ""}.
                      </small>
                    )}
                    <CertificateLink e={e} v={v} />
                    {e.status === "active" ? (
                      <a className="btn wide" href={openLesson(e)}>
                        {e.completed
                          ? "Revisar curso"
                          : e.last
                            ? "Continuar curso"
                            : "Começar curso"}
                      </a>
                    ) : (
                      <p>{e.reason || "Sua solicitação está com a equipe."}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {!list.length && (
            <Empty>
              <h3>Você ainda não tem cursos nesta lista.</h3>
              <a className="btn" href="/cursos">
                Explorar cursos
              </a>
            </Empty>
          )}
        </>
      )}
      {section === "salvos" && (
        <>
          <h2>Cursos salvos</h2>
          <div className="cards">
            {v.courses
              .filter((c) => v.fav.includes(c.id))
              .map((c) => (
                <CourseCard v={v} c={c} key={c.id} />
              ))}
          </div>
          {!v.courses.some((c) => v.fav.includes(c.id)) && (
            <Empty>
              Use o marcador na capa para salvar um curso.{" "}
              <a className="link" href="/cursos">
                Ver catálogo
              </a>
            </Empty>
          )}
        </>
      )}
      {section === "historico" && (
        <div className="stack">
          <h2>Histórico de conclusões</h2>
          {job.note}
          {done.map((e) => (
            <div key={e.id} className="surface panel">
              <h3>{e.course.title}</h3>
              <p>
                Versão {e.version} · Concluído em {when(e.completed!)} ·{" "}
                {e.course.duration}
              </p>
              <CertificateLink e={e} v={v} />
            </div>
          ))}
          {!done.length && (
            <Empty>Os cursos concluídos serão exibidos aqui.</Empty>
          )}
        </div>
      )}
      {section === "pedidos" && (
        <div className="stack">
          <h2>Minhas solicitações</h2>
          {v.tickets.map((t) => (
            <div className="surface panel" key={t.id}>
              <span className="category">
                {t.kind} · {t.status}
              </span>
              <h3>{t.subject}</h3>
              <p>{t.message}</p>
              {t.kind === "Certificado" && (
                <a
                  className="link"
                  href={"/portal/certificados/" + t.enrollment}
                >
                  Acompanhar certificado
                </a>
              )}
              {t.answer && <p className="notice">{t.answer}</p>}
            </div>
          ))}
          {!v.tickets.length && (
            <Empty>Nenhuma solicitação até o momento.</Empty>
          )}
        </div>
      )}
    </div>
  );
}
function LessonView({ e, l }: { e: Enroll; l: Lesson }) {
  const ls = e.course.lessons,
    index = ls.findIndex((x) => x.id === l.id),
    base = "/portal/aula/" + e.id + "/";
  const video = useRef<HTMLVideoElement>(null),
    pending = useRef<any>(null),
    saving = useRef(false),
    started = useRef(false);
  const resumed = useRef(false);
  function restore() {
    const el = video.current;
    if (!el || el.readyState < 1 || resumed.current) return;
    const pos = e.progress[l.id]?.position || 0;
    resumed.current = true;
    if (pos && pos < el.duration - 1) el.currentTime = pos;
  }
  const [sync, setSync] = useState("Sincronizando…"),
    [ask, setAsk] = useState(false),
    [finish, setFinish] = useState(false);
  const job = useJob();
  function snapshot(extra: Record<string, unknown> = {}) {
    return {
      id: e.id,
      lesson: l.id,
      stamp: Date.now(),
      position:
        video.current && video.current.readyState
          ? video.current.currentTime
          : undefined,
      ...extra,
    };
  }
  async function flush() {
    if (!pending.current || saving.current) return;
    saving.current = true;
    const payload = pending.current;
    try {
      await api("progress", payload);
      if (pending.current === payload) pending.current = null;
      setSync("Progresso salvo");
    } catch {
      setSync("Sincronização pendente. Reconecte para salvar.");
    } finally {
      saving.current = false;
    }
  }
  function save(visit = false) {
    if (!visit && !video.current?.readyState) return;
    pending.current = snapshot({ visit });
    void flush();
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      restore();
      save(true);
    }
    const retry = setInterval(() => {
      if (pending.current) void flush();
      else if (video.current && !video.current.paused) save();
    }, 15000);
    const leave = () => {
      if (video.current?.readyState)
        fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-eprest": "1" },
          body: JSON.stringify({ action: "progress", ...snapshot() }),
          keepalive: true,
        }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("online", flush);
    return () => {
      clearInterval(retry);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("online", flush);
    };
  }, []);
  async function go(id: string) {
    await api("progress", snapshot());
    location.assign(base + id);
  }
  async function complete() {
    const r = await api("progress", snapshot({ done: true }));
    if (r.go) {
      location.assign(r.go);
      return;
    }
    if (r.complete && !e.completed) {
      setFinish(true);
      return;
    }
    const dest =
      ls[index + 1] ||
      ls.find((x) => x.id !== l.id && x.required && !e.progress[x.id]?.done);
    location.assign(dest ? base + dest.id : "/portal");
  }
  return (
    <div className="wrap page classroom">
      <a className="link" href="/portal">
        Meus cursos
      </a>
      <h1>{e.course.title}</h1>
      <div className="split">
        <div className={"surface panel reading" + (l.book ? " with-book" : "")}>
          <span className="category">
            {l.module} · Aula {index + 1} de {ls.length}
          </span>
          <h2>{l.title}</h2>
          {l.video && (
            <video
              ref={video}
              controls
              playsInline
              preload="metadata"
              src={"/arquivo/" + l.video}
              onPause={() => save()}
              onLoadedMetadata={restore}
            >
              {l.vtt && (
                <track
                  kind="captions"
                  label="Português"
                  srcLang="pt"
                  src={"/arquivo/" + l.vtt}
                  default
                />
              )}
            </video>
          )}
          {l.body && <p className="textbody">{l.body}</p>}
          {l.book && (
            <BookReader
              key={l.id}
              target={{ enrollment: e.id, lesson: l.id }}
            />
          )}
          {l.pdf && (
            <a
              className="btn line"
              href={"/arquivo/" + l.pdf}
              target="_blank"
              rel="noreferrer"
            >
              <FileText />
              Baixar material em PDF
            </a>
          )}
          <div className="spread actions">
            <button
              className="btn line"
              disabled={index === 0 || job.busy}
              onClick={() => job.run(() => go(ls[index - 1].id))}
            >
              Aula anterior
            </button>
            <button
              className="btn"
              disabled={job.busy}
              onClick={() => job.run(complete)}
            >
              <Check />
              {e.progress[l.id]?.done
                ? ls[index + 1]
                  ? "Próxima aula"
                  : "Voltar aos cursos"
                : "Concluir aula"}
            </button>
          </div>
          {job.note}
          <div className="spread">
            <small role="status">{sync}</small>
            <button className="link row" onClick={() => setAsk(true)}>
              <MessageSquare size={16} />
              Enviar dúvida
            </button>
          </div>
        </div>
        <aside className="surface panel chapters">
          <h3>Conteúdo do curso</h3>
          <Meter e={e} />
          {[...new Set(ls.map((m) => m.module))].map((m) => (
            <details key={m} open={l.module === m}>
              <summary>{m}</summary>
              {ls
                .filter((x) => x.module === m)
                .map((x) => (
                  <button
                    className={l.id === x.id ? "active" : ""}
                    key={x.id}
                    onClick={() => job.run(() => go(x.id))}
                  >
                    {e.progress[x.id]?.done ? (
                      <CheckCircle2 color="#058261" />
                    ) : x.video ? (
                      <PlayCircle />
                    ) : (
                      <BookOpen />
                    )}
                    {x.title}
                    {!x.required ? " (opcional)" : ""}
                  </button>
                ))}
              {e.course.exams
                .filter((x) => x.module === m)
                .map((x) => (
                  <a key={x.id} className="examnav link" href={examLink(e, x)}>
                    Prova • {x.title}
                    <small>{examState(e, x)}</small>
                  </a>
                ))}
            </details>
          ))}
          {e.course.exams
            .filter((x) => !x.module)
            .map((x) => (
              <a key={x.id} className="examnav link" href={examLink(e, x)}>
                Prova final • {x.title}
                <small>{examState(e, x)}</small>
              </a>
            ))}
        </aside>
      </div>
      {ask && (
        <Modal title="Enviar uma dúvida" close={() => setAsk(false)}>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              job.run(async () => {
                await api("ticket", {
                  kind: "Dúvida",
                  id: e.id,
                  message: l.title + " • " + data.get("message"),
                });
                setAsk(false);
                job.setOk("Dúvida enviada. Acompanhe em Solicitações.");
              });
            }}
          >
            <Field label="Mensagem">
              <textarea
                name="message"
                required
                rows={5}
                minLength={2}
                maxLength={2700}
              />
            </Field>
            {job.note}
            <small>
              A equipe da escola receberá esta mensagem. Evite informar dados
              pessoais ou documentos.{" "}
              <a
                href="/privacidade"
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                Privacidade
              </a>
            </small>
            <button disabled={job.busy} className="btn">
              Enviar dúvida
            </button>
          </form>
        </Modal>
      )}
      {finish && (
        <Modal
          title="Curso concluído!"
          close={() => location.assign("/portal")}
        >
          <p>
            Você concluiu as aulas obrigatórias de {e.course.title}. O registro
            foi salvo no seu histórico.
          </p>
          <a className="btn yellow wide" href={"/portal/certificados/" + e.id}>
            Solicitar certificado
          </a>{" "}
          <a className="link" href="/portal/historico">
            Ver histórico
          </a>
        </Modal>
      )}
    </div>
  );
}
