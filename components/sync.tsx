"use client";
import { useState } from "react";
import { RefreshCw, CheckCircle2 } from "lucide-react";
import { api, Modal } from "./ui";
import type { Collection } from "@/lib/books/drive";
import type { Preview } from "@/lib/books/sync";

export function Sync({
  folder,
  disabled,
}: {
  folder: Collection;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false),
    [courses, setCourses] = useState<Preview[]>([]),
    [ids, select] = useState<string[]>([]),
    [include, setInclude] = useState(true),
    [busy, working] = useState(false),
    [error, fail] = useState(""),
    [done, setDone] = useState("");
  const can = (c: Preview) =>
    !c.issue &&
    (!include || !c.studentIssue) &&
    (c.published || c.draft || (include && c.enrolled > 0));
  const chosen = courses.filter((c) => ids.includes(c.id) && can(c));
  async function request(apply = false) {
    working(true);
    fail("");
    setDone("");
    if (!apply) {
      setOpen(true);
      select([]);
      setCourses([]);
      setInclude(true);
    }
    try {
      const ref = { id: folder.id, revision: folder.revision };
      if (apply) {
        const res = await api("syncDrive", {
          op: "apply",
          ...ref,
          includeEnrolled: include,
          targets: chosen.map(({ id, stamp }) => ({ id, stamp })),
        });
        setDone(
          "Atualização concluída em " +
            res.count +
            (res.count === 1 ? " curso e " : " cursos e ") +
            res.migrated +
            (res.migrated === 1 ? " matrícula." : " matrículas."),
        );
      } else
        setCourses((await api("syncDrive", { op: "plan", ...ref })).courses);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Falha ao consultar cursos.");
    } finally {
      working(false);
    }
  }
  const close = () => {
    if (!busy) setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        disabled={disabled || busy}
        className="btn line"
        onClick={() => request()}
      >
        <RefreshCw />
        Atualizar cursos
      </button>
      {open && (
        <Modal title="Atualizar cursos" close={close}>
          <div className="d-form sync">
            {done ? (
              <>
                <p className="notice" role="status">
                  <CheckCircle2 />
                  {done}
                </p>
                <button className="btn" onClick={close}>
                  Concluir
                </button>
              </>
            ) : (
              <>
                <strong>
                  {folder.name} · Revisão {folder.revision}
                </strong>
                {!busy && !courses.length && !error && (
                  <p>
                    Nenhum curso vinculado. Use “Selecionar coleção” no conteúdo
                    do curso para criar o vínculo.
                  </p>
                )}
                {!!courses.length && (
                  <>
                    <p>
                      Marque os cursos que devem receber esta revisão. A
                      publicação e o rascunho são atualizados em separado. O
                      rascunho continua privado.
                    </p>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={include}
                        disabled={busy}
                        onChange={(e) => setInclude(e.target.checked)}
                      />
                      Incluir matrículas ainda não concluídas
                    </label>
                    <small>
                      {include
                        ? "O progresso e as provas são mantidos. Para essas turmas, novas aulas são opcionais e as removidas continuam disponíveis. Quem já concluiu fica na versão original."
                        : "As matrículas atuais ficam na versão anterior. Você pode atualizá-las depois."}{" "}
                      Aulas com conteúdo próprio são preservadas.
                    </small>
                    <div className="d-scroll">
                      {courses.map((c) => (
                        <section className="sync-course" key={c.id}>
                          <label className="check">
                            <input
                              type="checkbox"
                              disabled={busy || !can(c)}
                              checked={can(c) && ids.includes(c.id)}
                              onChange={(e) =>
                                select(
                                  e.target.checked
                                    ? [...ids, c.id]
                                    : ids.filter((id) => id !== c.id),
                                )
                              }
                            />
                            <strong>{c.title}</strong>
                          </label>
                          <small>
                            {[
                              !c.pending && "Em dia",
                              c.published && "Publicado",
                              c.draft && "Rascunho",
                              (include ? c.enrolled : 0) +
                                ((include ? c.enrolled : 0) === 1
                                  ? " matrícula a atualizar"
                                  : " matrículas a atualizar"),
                              c.completed +
                                (c.completed === 1
                                  ? " concluída"
                                  : " concluídas"),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                          {c.legacy && (
                            <small>
                              <b>Possível vínculo da v5.2.</b> As apostilas
                              coincidem. Selecione somente se reconhecer a
                              coleção.
                            </small>
                          )}
                          {!!(c.issue || (include && c.studentIssue)) && (
                            <p className="notice error">
                              {c.issue || c.studentIssue}
                            </p>
                          )}
                          {c.pending && (
                            <details>
                              <summary>
                                {c.diff.added.length}
                                {c.diff.added.length === 1
                                  ? " nova"
                                  : " novas"}{" "}
                                · {c.diff.changed.length}
                                {c.diff.changed.length === 1
                                  ? " alterada"
                                  : " alteradas"}{" "}
                                · {c.diff.removed.length}
                                {c.diff.removed.length === 1
                                  ? " removida"
                                  : " removidas"}
                                {c.diff.reordered ? " · Nova ordem" : ""}
                              </summary>
                              {c.diff.added.map((s) => (
                                <p key={"a" + s}>Adicionar · {s}</p>
                              ))}
                              {c.diff.changed.map((s) => (
                                <p key={"b" + s}>Atualizar · {s}</p>
                              ))}
                              {c.diff.removed.map((s) => (
                                <p key={"c" + s}>Retirar da coleção · {s}</p>
                              ))}
                              {c.diff.reordered && (
                                <p>Reordenar conforme o Drive.</p>
                              )}
                              {!c.diff.added.length &&
                                !c.diff.changed.length &&
                                !c.diff.removed.length &&
                                !c.diff.reordered && (
                                  <p>Registrar o vínculo com esta revisão.</p>
                                )}
                            </details>
                          )}
                        </section>
                      ))}
                    </div>
                  </>
                )}
                {busy && <small role="status">Processando…</small>}
                {error && (
                  <p role="alert" className="notice error">
                    {error}
                  </p>
                )}
                <div className="spread">
                  <button className="link" disabled={busy} onClick={close}>
                    Cancelar
                  </button>
                  {error ? (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => request()}
                    >
                      Rever prévia
                    </button>
                  ) : (
                    <button
                      className="btn"
                      disabled={busy || !chosen.length}
                      onClick={() => request(true)}
                    >
                      Confirmar atualização ({chosen.length})
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
