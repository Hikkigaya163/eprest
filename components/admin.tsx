"use client";
import { Drive } from "./drive";
import { appendLessons, countBooks, type Collection } from "@/lib/books/drive";
import { BookBatch, BookField } from "./books";
import type { BookOption } from "@/lib/books/format";
import { Launch } from "./launch";
import { AccountActions, PrivateData } from "./identity";
import { OwnerSettings, Tags, TagSelect } from "./settings";
import { certificateText } from "@/lib/shared";
import { readerChannel } from "@/lib/books/client";
import { useEffect, useState, useRef, type ChangeEvent } from "react";
import {
  Plus,
  ChevronUp,
  ChevronDown,
  Copy,
  Eye,
  Upload,
  CheckCircle,
  Download,
} from "lucide-react";
import {
  blank,
  checkCourse,
  emptyLesson,
  normalize,
  tally,
  categories,
  modes,
  type Course,
  type Content,
  type View,
  type Lesson,
  type Enroll,
} from "@/lib/model";
import {
  Field,
  api,
  useJob,
  show,
  Modal,
  Empty,
  when,
  Select,
  Meter,
} from "./ui";
import { Roles } from "./roles";
import { Detail } from "./site";
import { ExamEditor, ExamDesk } from "./exams";
const labels = [
  ["cursos", "Cursos"],
  ["drive", "Drive"],
  ["alunos", "Alunos"],
  ["matriculas", "Matrículas"],
  ["solicitacoes", "Solicitações"],
  ["provas", "Provas"],
  ["certificados", "Certificados"],
  ["tags", "Tags"],
  ["equipe", "Contas e cargos"],
  ["configuracoes", "Configurações"],
  ["emails", "E-mails"],
  ["auditoria", "Auditoria"],
  ["publicacao", "Publicação"],
];
function exportData(list: Enroll[]) {
  const rows = [
    [
      "Aluno",
      "E-mail",
      "Curso",
      "Versão",
      "Situação",
      "Avanço",
      "Atualização",
      "Conclusão",
    ],
    ...list.map((e) => [
      e.person!.name,
      e.person!.email,
      e.course.title,
      e.version,
      tally(e).state,
      tally(e).pct + "%",
      e.updated,
      e.completed || "",
    ]),
  ];
  const csv = rows
    .map((row) =>
      row
        .map((x) => {
          const s = String(x);
          return (
            '"' +
            (/^[\s=+@-]/.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"'
          );
        })
        .join(";"),
    )
    .join("\r\n");
  const href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
  );
  const a = document.createElement("a");
  a.href = href;
  a.download = "matriculas.csv";
  a.click();
  URL.revokeObjectURL(href);
}
export function Admin({ v, args }: { v: View; args: Record<string, string> }) {
  const area = v.path[1] || "cursos",
    id = v.path[2];
  // Remove o acervo da tela também quando o usuário sai em outra aba.
  useEffect(() => {
    if (area !== "drive" && area !== "cursos") return;
    const reset = () => {
      document.body.hidden = true;
      location.replace("/entrar");
    };
    const storage = (e: StorageEvent) => {
      if (e.key === readerChannel && e.newValue) reset();
    };
    const resume = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel(readerChannel);
      channel.onmessage = reset;
    } catch {}
    window.addEventListener("storage", storage);
    window.addEventListener("pageshow", resume);
    return () => {
      channel?.close();
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", resume);
    };
  }, [area]);
  const owner = v.user?.role === "owner",
    job = useJob();
  const [search, setSearch] = useState(args.busca || ""),
    [status, setStatus] = useState(args.status || "Todas"),
    [cid, setCid] = useState("Todos os cursos"),
    [sort, setSort] = useState("Mais recentes");
  const [action, setAction] = useState<{ e: Enroll; s: string } | null>(null);
  const hit = (s: string) => normalize(s).includes(normalize(search));
  const records = v.all.filter(
    (e) =>
      hit(
        e.person!.email + e.person!.name + e.course.title + e.id.slice(0, 8),
      ) &&
      (status === "Todas" || tally(e).state === status) &&
      (cid === "Todos os cursos" || cid === e.course.title),
  );
  if (sort === "Mais antigos") records.reverse();
  const studentList = v.people.filter(
    (p) => p.role === "student" && hit(p.email + p.name),
  );
  const activeCourses = v.courses.filter((c) => hit(c.title));
  const [ticketStatus, setTicketStatus] = useState("Todas");
  const messages = v.tickets.filter(
    (t) =>
      (area === "certificados"
        ? t.kind === "Certificado"
        : t.kind !== "Certificado") &&
      hit(t.name + t.email + t.subject + t.kind) &&
      (ticketStatus === "Todas" || t.status === ticketStatus),
  );

  if (area === "cursos" && id) {
    const folder =
      id === "novo" && args.colecao
        ? v.collections?.find(
            (c) => c.id === args.colecao && !c.archived && countBooks(c) > 0,
          )
        : undefined;
    if (id === "novo" && args.colecao && !folder)
      return (
        <div className="wrap page">
          <Empty>
            Coleção indisponível.{" "}
            <a className="link" href="/admin/drive">
              Voltar ao Drive
            </a>
          </Empty>
        </div>
      );
    const c = v.courses.find((c) => c.id === id);
    return id === "novo" || c ? (
      <Editor
        v={v}
        folder={folder}
        course={c}
        exams={!!args.provas}
        copy={!!args.copiar}
      />
    ) : (
      <Empty>Curso não encontrado.</Empty>
    );
  }
  return (
    <div className="wrap page workspace">
      <div className="spread">
        <h1>Administração</h1>
        {area === "cursos" && (
          <a className="btn" href="/admin/cursos/novo">
            <Plus />
            Novo curso
          </a>
        )}
      </div>
      <div className="subnav">
        {labels
          .filter(
            ([key]) =>
              owner ||
              [
                "cursos",
                "drive",
                "alunos",
                "matriculas",
                "solicitacoes",
                "provas",
                "certificados",
              ].includes(key),
          )
          .map(([id, t]) => (
            <a
              aria-current={area === id ? "page" : undefined}
              className={area === id ? "current" : ""}
              key={id}
              href={"/admin/" + id}
            >
              {t}
            </a>
          ))}
      </div>
      {area === "cursos" && (
        <div className="stats">
          {[
            [
              "Publicados",
              v.courses.filter((c) => c.version && !c.archived).length,
              "cursos",
            ],
            [
              "Alunos",
              v.people.filter((u) => u.role === "student").length,
              "alunos",
            ],
            [
              "Aguardando liberação",
              v.all.filter((e) => e.status === "pending").length,
              "matriculas?status=Aguardando%20libera%C3%A7%C3%A3o",
            ],
            [
              "Solicitações abertas",
              v.tickets.filter(
                (t) => t.status === "Em aberto" && t.kind !== "Certificado",
              ).length,
              "solicitacoes",
            ],
            [
              "Certificados em aberto",
              v.tickets.filter(
                (t) => t.kind === "Certificado" && t.status === "Em aberto",
              ).length,
              "certificados",
            ],
          ].map(([l, n, s]) => (
            <a href={"/admin/" + s} className="surface" key={l}>
              {l}
              <strong>{n}</strong>
            </a>
          ))}
        </div>
      )}
      {area === "drive" ? (
        <Drive v={v} tab={args.aba} />
      ) : (
        <div className="spread heading">
          <h2>{labels.find((l) => l[0] === area)?.[1]}</h2>
          {!["configuracoes", "emails", "publicacao"].includes(area) && (
            <input
              type="search"
              className="find"
              placeholder={
                area === "cursos"
                  ? "Buscar por título"
                  : area === "matriculas"
                    ? "Aluno, curso ou matrícula"
                    : "Pesquisar nesta lista"
              }
              aria-label="Pesquisar nesta lista"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          )}
        </div>
      )}
      {job.note}
      {owner && ["configuracoes", "emails"].includes(area) && (
        <OwnerSettings v={v} tab={args.aba} />
      )}
      {area === "publicacao" && owner && v.launch && <Launch v={v} />}
      {area === "tags" && owner && <Tags v={v} search={search} />}
      {area === "provas" && <ExamDesk v={v} search={search} />}
      {area === "cursos" && (
        <div className="spread adlinks">
          <a className="link" href="/cursos-gratuitos">
            Ver página de anúncios ↗
          </a>
          <a className="link" href="/admin/provas">
            Provas a corrigir (
            {
              v.all.flatMap((e) => e.attempts).filter((t) => t.score === null)
                .length
            }
            )
          </a>
        </div>
      )}
      {area === "cursos" && (
        <div className="surface rows">
          {activeCourses.map((c) => (
            <div className="item" key={c.id}>
              <img src={c.cover} alt="" />
              <div className="grow">
                <h3>{c.title}</h3>
                <small>
                  {c.archived
                    ? "Arquivado"
                    : c.version
                      ? "Publicado · v" + c.version
                      : "Rascunho"}
                  {c.version && c.editing ? " • Alterações em rascunho" : ""} ·{" "}
                  {c.lessons.length} {c.lessons.length === 1 ? "aula" : "aulas"}
                </small>
              </div>
              <div className="row">
                {c.version > 0 && !c.archived && (
                  <a className="link" href={"/cursos-gratuitos/" + c.slug}>
                    Anúncio ↗
                  </a>
                )}
                <a className="btn line" href={"/admin/cursos/" + c.id}>
                  Editar
                </a>
                <a
                  className="btn line"
                  href={"/admin/cursos/" + c.id + "?copiar=1"}
                >
                  <Copy />
                  Duplicar
                </a>
                <button
                  className="link"
                  onClick={() => {
                    if (
                      confirm(
                        (c.archived ? "Restaurar " : "Arquivar ") +
                          c.title +
                          "? As matrículas serão mantidas.",
                      )
                    )
                      job.run(async () =>
                        show(await api("archive", { id: c.id })),
                      );
                  }}
                >
                  {c.archived ? "Restaurar" : "Arquivar"}
                </button>
              </div>
            </div>
          ))}
          {!activeCourses.length && <Empty>Nenhum curso encontrado.</Empty>}
        </div>
      )}
      {area === "alunos" && (
        <div className="surface rows">
          {studentList.map((p) => (
            <div key={p.id} className="item">
              <div className="grow">
                <b>
                  {p.name}
                  {p.blocked ? " · Bloqueado" : ""}
                </b>
                <p>{p.email}</p>
              </div>
              <a
                className="btn line"
                href={"/admin/matriculas?busca=" + encodeURIComponent(p.email)}
              >
                Matrículas ({v.all.filter((e) => e.uid === p.id).length})
              </a>
              <AccountActions p={p} me={v.user!} demo={v.demo} />
            </div>
          ))}
          {!studentList.length && <Empty>Nenhum aluno encontrado.</Empty>}
        </div>
      )}
      {area === "matriculas" && (
        <>
          <div className="row filterrow">
            <Select
              label="Curso"
              options={[
                "Todos os cursos",
                ...new Set(v.all.map((e) => e.course.title)),
              ]}
              value={cid}
              onChange={setCid}
            />
            <Select
              label="Situação"
              options={[
                "Todas",
                "Aguardando liberação",
                "Em andamento",
                "Não iniciado",
                "Concluído",
                "Validação pendente",
                "Em correção",
                "Prova pendente",
                "Pedido recusado",
                "Suspenso",
              ]}
              value={status}
              onChange={setStatus}
            />
            <Select
              label="Atualização"
              options={["Mais recentes", "Mais antigos"]}
              value={sort}
              onChange={setSort}
            />
            {owner && (
              <button
                className="btn line"
                onClick={() =>
                  job.run(async () => {
                    await api("export");
                    exportData(records);
                  })
                }
              >
                <Download />
                Exportar CSV
              </button>
            )}
          </div>
          <div className="stack">
            {records.map((e) => (
              <div className="surface panel" key={e.id}>
                <span className="category">{tally(e).state}</span>
                <h3>
                  {e.person!.name} · {e.course.title}
                </h3>
                <small>
                  {e.person!.email} · v{e.version} · Matrícula{" "}
                  {e.id.slice(0, 8).toUpperCase()} · Atualização em{" "}
                  {when(e.updated)}
                </small>
                <Meter e={e} />
                {e.reason && <p>{e.reason}</p>}
                {e.evidence && <p>Validação registrada · {e.evidence}</p>}
                <div className="row">
                  {e.status !== "active" ? (
                    <button
                      className="btn"
                      onClick={() => setAction({ e, s: "active" })}
                    >
                      Liberar acesso
                    </button>
                  ) : (
                    <button
                      className="btn line"
                      onClick={() => setAction({ e, s: "suspended" })}
                    >
                      Suspender acesso
                    </button>
                  )}
                  {e.status === "pending" && (
                    <button
                      className="btn line"
                      onClick={() => setAction({ e, s: "declined" })}
                    >
                      Recusar
                    </button>
                  )}
                  {tally(e).state === "Validação pendente" && (
                    <button
                      className="btn"
                      onClick={() => setAction({ e, s: "evidence" })}
                    >
                      Registrar aprovação
                    </button>
                  )}
                </div>
              </div>
            ))}
            {!records.length && (
              <Empty>Nenhuma matrícula com estes filtros.</Empty>
            )}
          </div>
          {action && (
            <Modal
              title={
                action.s === "evidence"
                  ? "Validar requisitos"
                  : "Alterar matrícula"
              }
              close={() => setAction(null)}
            >
              <form
                className="stack"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const reason = new FormData(ev.currentTarget).get("reason");
                  job.run(async () =>
                    show(
                      await api(
                        action.s === "evidence" ? "evidence" : "access",
                        { id: action.e.id, status: action.s, reason },
                      ),
                    ),
                  );
                }}
              >
                <p>
                  {action.e.person!.name} · {action.e.course.title}
                </p>
                <Field
                  label={
                    action.s === "evidence"
                      ? "Referência da aprovação de todos os requisitos exigidos"
                      : "Motivo que será informado ao aluno"
                  }
                >
                  <textarea required rows={4} name="reason" minLength={2} />
                </Field>
                {job.note}
                <button className="btn" disabled={job.busy}>
                  Confirmar
                </button>
              </form>
            </Modal>
          )}
        </>
      )}
      {["solicitacoes", "certificados"].includes(area) && (
        <div className="stack">
          <div className="spread">
            <p>
              {area === "certificados"
                ? "Confira os dados e responda ao aluno. O documento é emitido e entregue pela escola fora do portal."
                : "Dúvidas dos alunos e pedidos de turma."}
            </p>
            <Select
              label="Filtrar por situação"
              value={ticketStatus}
              onChange={setTicketStatus}
              options={[
                "Todas",
                "Em aberto",
                "Em análise",
                "Respondido",
                "Encerrado",
                ...(area === "certificados"
                  ? [
                      "Aguardando correção",
                      "Encaminhado para emissão",
                      "Entregue externamente",
                      "Indeferido",
                    ]
                  : []),
              ]}
            />
          </div>
          {messages.map((t) => (
            <div className="surface panel" key={t.id}>
              <span className="category">
                {t.kind} · {t.status} · {when(t.created)}
              </span>
              <h3>{t.subject}</h3>
              <small>
                {t.name} · {t.email}
              </small>
              <p className="textbody">{t.message}</p>
              {t.kind === "Certificado" && <PrivateData t={t} />}
              <form
                className="stack"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const b = Object.fromEntries(new FormData(ev.currentTarget));
                  job.run(async () =>
                    show(await api("answer", { id: t.id, ...b })),
                  );
                }}
              >
                {t.kind === "Certificado" && (
                  <small>
                    O aluno recebe esta resposta por e-mail quando os envios
                    estão ativos. Não escreva o CPF nem a data de nascimento.
                  </small>
                )}
                <Field label="Resposta">
                  <textarea
                    name="answer"
                    defaultValue={t.answer}
                    required
                    minLength={2}
                  />
                </Field>
                <div className="row">
                  <select
                    name="status"
                    aria-label="Situação"
                    defaultValue={
                      t.status === "Em aberto"
                        ? t.kind === "Certificado"
                          ? "Em análise"
                          : "Respondido"
                        : t.status
                    }
                  >
                    <option>Respondido</option>
                    <option>Em análise</option>
                    {t.kind === "Certificado" && (
                      <>
                        <option>Aguardando correção</option>
                        <option>Encaminhado para emissão</option>
                        <option>Entregue externamente</option>
                        <option>Indeferido</option>
                      </>
                    )}
                    <option>Encerrado</option>
                  </select>
                  <button disabled={job.busy} className="btn">
                    Salvar resposta
                  </button>
                </div>
              </form>
            </div>
          ))}
          {!messages.length && <Empty>Não há solicitações nesta lista.</Empty>}
        </div>
      )}
      {area === "equipe" && owner && (
        <Roles
          v={v}
          people={v.people.filter((p) => hit(p.email + " " + p.name))}
        />
      )}
      {area === "auditoria" && owner && (
        <div className="surface rows">
          {v.events
            .filter((e) => hit(e.who + e.event))
            .map((e, i) => (
              <div className="item" key={i}>
                <b>{e.who}</b>
                <span className="grow">{e.event}</span>
                <small>
                  {new Date(e.created).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </small>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
function FileUpload({
  kind,
  value,
  change,
  busy,
}: {
  kind: "video" | "pdf" | "cover" | "vtt";
  value: string;
  change: (v: string) => void;
  busy: (adding: boolean) => void;
}) {
  const [pct, setPct] = useState(-1),
    [error, setError] = useState("");
  const cancel = useRef<AbortController | null>(null);
  const info = {
    pdf: ["PDF", "application/pdf"],
    video: ["Vídeo", "video/mp4,video/webm"],
    cover: ["Capa", "image/jpeg,image/webp,image/png"],
    vtt: ["Legenda", ".vtt"],
  }[kind];
  async function upload(ev: ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    if (!file) return;
    ev.target.value = "";
    setError("");
    setPct(0);
    busy(true);
    const ctrl = new AbortController();
    cancel.current = ctrl;
    try {
      if (file.size === 0) throw Error("Arquivo vazio.");
      let offset = 0,
        id = "";
      while (offset < file.size) {
        const part = file.slice(offset, offset + 2 * 1024 * 1024);
        const params = new URLSearchParams({
          id,
          type: kind === "vtt" ? "text/vtt" : file.type,
          name: file.name,
          offset: String(offset),
          total: String(file.size),
        });
        const r = await fetch("/upload?" + params, {
          method: "POST",
          headers: { "x-eprest": "1" },
          body: part,
          signal: ctrl.signal,
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        id = data.id;
        offset = data.offset;
        setPct(Math.round((100 * offset) / file.size));
      }
      change(kind === "cover" ? "/arquivo/" + id : id);
    } catch (e) {
      setError(
        ctrl.signal.aborted
          ? "Envio cancelado."
          : e instanceof Error
            ? e.message
            : "Envie o arquivo novamente.",
      );
    } finally {
      busy(false);
      setPct(-1);
    }
  }
  return (
    <div className="uploader">
      <div className="row">
        <label className="btn line">
          {value ? <CheckCircle /> : <Upload />}
          {pct >= 0
            ? pct + "%"
            : kind === "cover"
              ? "Enviar capa"
              : value
                ? "Trocar " + info[0]
                : info[0]}
          <input
            type="file"
            className="sr-only"
            accept={info[1]}
            onChange={upload}
            disabled={pct >= 0}
          />
        </label>
        {pct >= 0 ? (
          <button className="link" onClick={() => cancel.current?.abort()}>
            Cancelar
          </button>
        ) : (
          value &&
          kind !== "cover" && (
            <>
              <a className="link" href={"/arquivo/" + value} target="_blank">
                Abrir
              </a>
              <button className="link danger" onClick={() => change("")}>
                Remover
              </button>
            </>
          )
        )}
      </div>
      {error && <small className="danger">{error}</small>}
    </div>
  );
}
function Editor({
  v,
  folder,
  course,
  exams,
  copy,
}: {
  v: View;
  folder?: Collection;
  course?: Course;
  exams: boolean;
  copy: boolean;
}) {
  const [content, setContent] = useState<Content>(() =>
    course
      ? { ...course, title: course.title + (copy ? " (cópia)" : "") }
      : folder
        ? {
            ...blank,
            title: folder.name,
            lessons: appendLessons([], folder.modules, undefined, folder),
          }
        : blank,
  );
  const [books, setBooks] = useState<BookOption[]>(v.books || []);
  function addBooks(items: BookOption[]) {
    setBooks((old) => [
      ...new Map([...items, ...old].map((b) => [b.id, b])).values(),
    ]);
  }
  const [step, setStep] = useState(exams ? 2 : 0),
    [preview, setPreview] = useState(false),
    [uploading, setUploading] = useState(0);
  const [id, setId] = useState(copy ? "" : course?.id || ""),
    [revision, setRevision] = useState(copy ? 0 : course?.revision || 0);
  const job = useJob(),
    c = content;
  function busy(adding: boolean) {
    setUploading((n) => n + (adding ? 1 : -1));
  }
  function patch(p: Partial<Content>) {
    job.setOk("");
    setContent((old) => ({ ...old, ...p }));
  }
  function adjust(l: Lesson, p: Partial<Lesson>) {
    setContent((old) => ({
      ...old,
      lessons: old.lessons.map((x) => (x.id === l.id ? { ...x, ...p } : x)),
    }));
    job.setOk("");
  }
  function move(n: number, by: number) {
    const a = c.lessons.slice();
    const [l] = a.splice(n, 1);
    a.splice(n + by, 0, l);
    patch({ lessons: a });
  }
  async function save(publish = false) {
    const error = checkCourse(c);
    if (publish && error) throw Error(error);
    if (publish && !confirm("Publicar uma nova versão para novas matrículas?"))
      return;
    const saved = await api("save", { id, revision, content: c, publish });
    if (publish) {
      location.assign("/admin/cursos");
      return;
    }
    setId(saved.id);
    setRevision(saved.revision);
    job.setOk("Rascunho salvo.");
    if (!id) history.replaceState(null, "", "/admin/cursos/" + saved.id);
  }
  function field(
    label: string,
    k:
      | "title"
      | "summary"
      | "duration"
      | "audience"
      | "requirements"
      | "language",
    area = false,
  ) {
    return (
      <Field label={label}>
        {area ? (
          <textarea
            rows={3}
            value={c[k]}
            onChange={(ev) => patch({ [k]: ev.target.value })}
          />
        ) : (
          <input
            value={c[k]}
            onChange={(ev) => patch({ [k]: ev.target.value })}
          />
        )}
      </Field>
    );
  }
  const steps = ["Dados", "Conteúdo", "Provas", "Regras", "Revisão"];
  const [importing, setImporting] = useState(false);
  const lock = job.busy || uploading > 0 || importing;
  const issue = checkCourse(c);
  if (preview)
    return (
      <>
        <div className="wrap">
          <button
            className="btn"
            style={{ marginTop: 25 }}
            onClick={() => setPreview(false)}
          >
            Voltar à edição
          </button>
        </div>
        <Detail
          v={v}
          course={{ ...c, id, slug: "", version: 0, archived: false }}
          preview
        />
      </>
    );
  return (
    <div className="wrap page editor">
      <a href="/admin/cursos" className="link">
        Todos os cursos
      </a>
      <div className="spread heading">
        <h1>{id ? "Editar curso" : "Novo curso"}</h1>
        <button
          className="btn line"
          disabled={lock}
          onClick={() => setPreview(true)}
        >
          <Eye />
          Ver como aluno
        </button>
      </div>
      {folder && !id && (
        <p className="notice" role="status">
          Coleção do Drive adicionada com {countBooks(folder)}{" "}
          {countBooks(folder) === 1 ? "aula" : "aulas"}. Confira os módulos em
          Conteúdo e salve o rascunho.
        </p>
      )}
      <div className="tabs">
        {steps.map((s, i) => (
          <button
            disabled={lock}
            key={s}
            aria-pressed={step === i}
            onClick={() => {
              job.setError("");
              setStep(i);
            }}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>
      <fieldset
        disabled={job.busy || importing}
        className="surface panel stack"
      >
        {step === 0 && (
          <>
            {field("Título do curso", "title")}
            <div className="pair">
              <Field label="Categoria">
                <Select
                  label="Categoria"
                  options={categories}
                  value={c.category}
                  onChange={(category) => patch({ category })}
                />
              </Field>
              <Field label="Modalidade">
                <Select
                  label="Modalidade"
                  options={modes}
                  value={c.mode}
                  onChange={(mode) =>
                    patch({
                      mode,
                      ...(mode === "Presencial"
                        ? { access: "group", practical: true }
                        : {}),
                    })
                  }
                />
              </Field>
              {field("Duração (ex. 8 h)", "duration")}
              {field("Idioma", "language")}
            </div>
            {field("Resumo", "summary", true)}
            {field("Público-alvo", "audience", true)}
            <TagSelect v={v} c={c} change={(tags) => patch({ tags })} />
            <div>
              <h3>Capa do curso</h3>
              <small>
                Envie uma imagem JPG, PNG ou WebP de até 8 MB. Prefira a
                proporção 16:9. A capa também aparece na página de anúncio.
              </small>
            </div>
            <div className="row">
              <img
                width="150"
                className="thumb"
                src={c.cover}
                alt="Capa escolhida"
              />
              <FileUpload
                kind="cover"
                value={c.cover}
                change={(cover) => patch({ cover })}
                busy={busy}
              />
            </div>
            <div className="row">
              {Array.from({ length: 9 }, (_, i) => (
                <button
                  key={i}
                  onClick={() => patch({ cover: "/fotos/" + i + ".webp" })}
                >
                  <img
                    className="thumb"
                    src={"/fotos/" + i + ".webp"}
                    width="72"
                    alt={"Capa " + (i + 1)}
                  />
                </button>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Organize as aulas</h2>
            <p>
              Selecione uma coleção do Drive ou cadastre as aulas
              individualmente. Aulas com o mesmo nome de módulo ficam agrupadas.
            </p>
            <BookBatch
              course={c.title}
              locked={lock}
              busy={setImporting}
              add={addBooks}
              lessons={c.lessons}
              change={(lessons) => patch({ lessons })}
            />
            {c.lessons.map((l, i) => (
              <details
                key={l.id}
                open={i === c.lessons.length - 1}
                className="editlesson"
              >
                <summary>
                  {i + 1}. {l.title || "Nova aula"}
                  {l.book && <span className="bk-tag">Apostila</span>}
                </summary>
                <div className="stack">
                  <div className="pair">
                    <Field label="Nome do módulo">
                      <input
                        value={l.module}
                        onChange={(e) => adjust(l, { module: e.target.value })}
                      />
                    </Field>
                    <Field label="Título da aula">
                      <input
                        value={l.title}
                        onChange={(e) => adjust(l, { title: e.target.value })}
                      />
                    </Field>
                  </div>
                  <Field label="Texto da aula">
                    <textarea
                      rows={6}
                      value={l.body}
                      onChange={(e) => adjust(l, { body: e.target.value })}
                    />
                  </Field>
                  <BookField
                    lesson={l}
                    options={books}
                    change={(p) => adjust(l, p)}
                    locked={lock}
                    busy={setImporting}
                    add={addBooks}
                  />
                  <div className="stack">
                    {(["video", "pdf", "vtt"] as const).map((k) => (
                      <FileUpload
                        key={k}
                        kind={k}
                        value={l[k]}
                        change={(val) => adjust(l, { [k]: val })}
                        busy={busy}
                      />
                    ))}
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={l.required}
                      onChange={(e) =>
                        adjust(l, { required: e.target.checked })
                      }
                    />
                    Aula obrigatória
                  </label>
                  <div className="row">
                    <button
                      className="btn line"
                      disabled={lock || !i}
                      onClick={() => move(i, -1)}
                    >
                      <ChevronUp />
                      Subir
                    </button>
                    <button
                      className="btn line"
                      disabled={lock || i === c.lessons.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ChevronDown />
                      Descer
                    </button>
                    <button
                      className="link danger"
                      disabled={lock}
                      onClick={() => {
                        if (confirm("Excluir esta aula do rascunho?"))
                          patch({ lessons: c.lessons.filter((x) => x !== l) });
                      }}
                    >
                      Excluir aula
                    </button>
                  </div>
                </div>
              </details>
            ))}
            <button
              className="btn line"
              disabled={lock}
              onClick={() =>
                patch({
                  lessons: [
                    ...c.lessons,
                    emptyLesson(
                      crypto.randomUUID(),
                      c.lessons.at(-1)?.module || "Módulo 1",
                    ),
                  ],
                })
              }
            >
              <Plus />
              Adicionar aula
            </button>
          </>
        )}
        {step === 2 && (
          <ExamEditor c={c} change={(exams) => patch({ exams })} />
        )}
        {step === 3 && (
          <>
            <div className="pair">
              <Field label="Forma de acesso">
                <select
                  value={c.access}
                  onChange={(e) =>
                    patch({ access: e.target.value as Content["access"] })
                  }
                >
                  <option value="open">Matrícula direta</option>
                  <option value="request">Com aprovação</option>
                  <option value="group">Turma gratuita para empresas</option>
                </select>
              </Field>
              <p>Todos os cursos são gratuitos.</p>
            </div>
            {field("Requisitos, avaliação e prática", "requirements", true)}
            <small>{certificateText}</small>
            {(
              [
                ["review", "Exigir aprovação em avaliação externa"],
                ["practical", "Exigir validação da prática presencial"],

                ["demo", "Identificar como demonstração"],
              ] as const
            ).map(([k, t]) => (
              <label className="check" key={k}>
                <input
                  type="checkbox"
                  checked={c[k]}
                  onChange={(ev) => patch({ [k]: ev.target.checked })}
                />
                {t}
              </label>
            ))}
            <small>
              Use a validação externa apenas para atividades realizadas fora do
              portal. As provas online já entram no cálculo de conclusão.
            </small>
          </>
        )}
        {step === 4 && (
          <>
            <h2>{c.title}</h2>
            <p>
              {c.category} · {c.mode} · {c.lessons.length}{" "}
              {c.lessons.length === 1 ? "aula" : "aulas"} · {c.duration}
            </p>
            <p>{c.summary}</p>
            {c.lessons.map((l, i) => (
              <p key={l.id}>
                {i + 1}. {l.module} · {l.title}
                {l.required ? " (obrigatória)" : ""}
                {l.book && " · Apostila protegida"}
                {l.pdf && " · PDF para download"}
              </p>
            ))}
            {c.exams.map((x) => (
              <p key={x.id}>
                Prova • {x.title} · {x.module || "Final do curso"} ·{" "}
                {x.questions.length} questões · mínimo {x.pass}/100
              </p>
            ))}
            <p>{certificateText}</p>
            <p className={"notice " + (issue ? "warn" : "")}>
              {issue ||
                "Os campos obrigatórios estão completos. Confira os anexos e as regras antes de publicar."}
            </p>
          </>
        )}
      </fieldset>
      {job.note}
      <div className="spread actions">
        <button
          className="btn line"
          disabled={lock}
          onClick={() => job.run(() => save())}
        >
          Salvar rascunho
        </button>
        <div className="row">
          {step > 0 && (
            <button
              className="link"
              disabled={lock}
              onClick={() => setStep(step - 1)}
            >
              Anterior
            </button>
          )}
          {step < 4 ? (
            <button
              className="btn"
              disabled={lock}
              onClick={() => {
                setStep(step + 1);
                window.scrollTo(0, 0);
              }}
            >
              Próxima etapa
            </button>
          ) : (
            <button
              className="btn yellow"
              disabled={lock || !!issue}
              onClick={() => job.run(() => save(true))}
            >
              Publicar curso
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
