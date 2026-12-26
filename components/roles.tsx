"use client";
import { useState } from "react";
import { Check, ChevronDown, RotateCcw, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { api, Empty, Modal, useJob, MfaField } from "./ui";
import { AccountActions } from "./identity";
import { roleLabels, type Role, type View, type User } from "@/lib/model";
const descriptions = {
  student: "Acessa o próprio portal, estuda e solicita certificados.",
  admin:
    "Gerencia cursos, alunos, matrículas, provas e solicitações. Pode consultar os dados dos certificados.",
  owner:
    "Tem acesso a toda a administração, inclusive cargos, exclusões, exportação, integrações e caixa de e-mail.",
};
export function Roles({ v, people }: { v: View; people: User[] }) {
  const job = useJob(),
    router = useRouter();
  const [pending, set] = useState<{ person: User; role: Role } | null>(null);
  const [filter, filterBy] = useState("all");
  const rows = people.filter((p) => filter === "all" || p.role === filter);
  const selected = pending?.person;
  function close() {
    set(null);
    job.setError("");
  }
  return (
    <section className="roleDesk">
      <p>
        Para mudar o acesso de uma pessoa, escolha o novo cargo e confirme. As
        sessões dessa conta serão encerradas.
      </p>
      <div className="spread roleTools">
        <div className="row" role="group" aria-label="Filtrar por cargo">
          {(["all", "student", "admin", "owner"] as const).map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={filter === k}
              onClick={() => filterBy(k)}
            >
              {k === "all" ? "Todos" : roleLabels[k]}{" "}
              <span>
                {people.filter((p) => k === "all" || p.role === k).length}
              </span>
            </button>
          ))}
        </div>
        {v.demo && v.user!.id === "owner" && (
          <button
            className="link row"
            disabled={job.busy}
            onClick={() => {
              if (
                confirm(
                  "Restaurar os cargos originais das quatro contas de exemplo? As outras sessões de teste serão encerradas.",
                )
              )
                job.run(async () => {
                  await api("resetDemoRoles");
                  filterBy("all");
                  router.refresh();
                  job.setOk("Cargos de teste restaurados.");
                });
            }}
          >
            <RotateCcw size={16} />
            Restaurar cargos de teste
          </button>
        )}
      </div>
      {!pending && job.note}
      {rows.length ? (
        <div className="roleRows surface">
          {rows.map((p) => {
            const self = p.id === v.user!.id,
              protectedRole = self || p.blocked || (p.demo && p.id === "owner");
            return (
              <article key={p.id} className="roleRow">
                <div className="personCell">
                  <span aria-hidden className="avatar">
                    {p.name
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div>
                    <strong>{p.name}</strong> {self && <small>· Você</small>}
                    {p.blocked && <small> · Bloqueado</small>}
                    <p>{p.email}</p>
                  </div>
                </div>
                <div className="rolePick">
                  {protectedRole ? (
                    <>
                      <b>
                        <ShieldCheck size={17} /> {roleLabels[p.role]}
                      </b>
                      <small>
                        {self
                          ? "Sua conta"
                          : p.blocked
                            ? "Reative para alterar"
                            : "Owner de teste protegido"}
                      </small>
                    </>
                  ) : (
                    <label>
                      <span>Cargo de {p.name}</span>
                      <span className="select">
                        <select
                          aria-label={"Cargo de " + p.name}
                          value={p.role}
                          disabled={job.busy}
                          onChange={(e) => {
                            job.setOk("");
                            job.setError("");
                            set({ person: p, role: e.target.value as Role });
                          }}
                        >
                          {Object.entries(roleLabels).map(([k, l]) => (
                            <option key={k} value={k}>
                              {l}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={17} />
                      </span>
                    </label>
                  )}
                </div>
                <div className="roleOps">
                  {p.demo ? (
                    <small>{self ? "" : "Demonstração"}</small>
                  ) : (
                    <AccountActions p={p} me={v.user!} demo={v.demo} />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty>Nenhuma conta encontrada com esses filtros.</Empty>
      )}
      {pending && selected && (
        <Modal title="Confirmar novo cargo" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const mfa = new FormData(e.currentTarget).get("mfa");
              job.run(async () => {
                await api("role", {
                  id: selected.id,
                  previous: selected.role,
                  role: pending.role,
                  mfa,
                });
                set(null);
                filterBy("all");
                router.refresh();
                job.setOk(
                  selected.name +
                    " agora tem o cargo de " +
                    roleLabels[pending.role] +
                    ".",
                );
              });
            }}
          >
            <p>
              <b>{selected.name}</b>
              <br />
              {selected.email}
            </p>
            <h3>
              {roleLabels[selected.role]} → {roleLabels[pending.role]}
            </h3>
            <p className="notice">{descriptions[pending.role]}</p>
            <small>
              {selected.demo
                ? "O novo cargo aparecerá na entrada de demonstração."
                : "A pessoa precisará entrar de novo. Gestores usam senha e autenticador. Quem só usava Google deve definir uma senha em Esqueci minha senha."}
            </small>
            {!v.demo && <MfaField />}
            {job.note}
            <div className="row">
              <button disabled={job.busy} className="btn">
                <Check size={16} />
                Confirmar alteração
              </button>
              <button
                className="btn line"
                type="button"
                disabled={job.busy}
                onClick={close}
              >
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
