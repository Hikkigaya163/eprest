"use client";
import { useState, useRef, type FormEvent } from "react";
import { BadgeCheck, ShieldCheck, FileCheck2, Eye, EyeOff } from "lucide-react";
import { MfaField, api, Field, useJob, Empty, when, show, Modal } from "./ui";
import {
  cpfMask,
  cpfValid,
  phoneMask,
  phoneValid,
  today,
  certificateText,
  type Identity,
  type Certificate,
} from "@/lib/shared";
import type { View, Ticket, User, Enroll } from "@/lib/model";
export function Telephone({ value = "" }: { value?: string }) {
  const [s, set] = useState(phoneMask(value));
  return (
    <Field label="Telefone com DDD">
      <input
        required
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        value={s}
        placeholder="(11) 90000-0000"
        onChange={(e) => {
          const v = phoneMask(e.target.value);
          set(v);
          e.target.setCustomValidity(
            phoneValid(v) ? "" : "Confira o telefone com DDD.",
          );
        }}
        onBlur={(e) =>
          e.target.setCustomValidity(
            phoneValid(s) ? "" : "Confira o telefone com DDD.",
          )
        }
      />
    </Field>
  );
}
export function IdentityFields({
  person,
  name,
}: {
  person?: Identity;
  name?: string;
}) {
  const [s, set] = useState(cpfMask(person?.cpf || ""));
  const full = s.length === 14,
    ok = cpfValid(s);
  return (
    <>
      <Field label="Nome completo">
        <input
          name="name"
          required
          maxLength={120}
          autoComplete="name"
          defaultValue={person?.name || name || ""}
          placeholder="Nome e sobrenome"
        />
      </Field>
      <div className="identityPair">
        <Field label="CPF">
          <input
            inputMode="numeric"
            name="cpf"
            placeholder="000.000.000-00"
            autoComplete="off"
            value={s}
            required
            aria-invalid={full && !ok}
            onChange={(e) => {
              const v = cpfMask(e.target.value);
              set(v);
              e.target.setCustomValidity(
                cpfValid(v) ? "" : "Revise o CPF informado.",
              );
            }}
          />
          <small
            aria-live="polite"
            className={ok ? "good" : full ? "invalid" : ""}
          >
            {full
              ? ok
                ? "Dígitos válidos"
                : "CPF inválido. Confira os números."
              : "Informe os 11 dígitos."}
          </small>
        </Field>
        <Telephone value={person?.phone} />
      </div>
    </>
  );
}
export function Acceptance() {
  return (
    <>
      <small>
        Usamos o CPF para identificar sua conta e conferir solicitações de
        certificado. O telefone é para contato sobre sua matrícula e seus
        pedidos.
      </small>
      <label className="check">
        <input type="checkbox" name="accept" required />
        <span>
          Li e aceito os{" "}
          <a href="/termos" className="link" target="_blank">
            termos de uso
          </a>{" "}
          e li a{" "}
          <a href="/privacidade" target="_blank" className="link">
            política de privacidade
          </a>{" "}
          e o{" "}
          <a href="/cookies" target="_blank" className="link">
            aviso de cookies
          </a>
          .
        </span>
      </label>
    </>
  );
}
export function GoogleEntry({
  client,
  finish,
}: {
  client: string;
  finish: (r: any) => Promise<void>;
}) {
  const job = useJob(),
    host = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<{
    proof: string;
    name: string;
    email: string;
  } | null>(null);
  const [loaded, setLoaded] = useState(false);
  if (!client) return null;
  async function begin() {
    if (!(window as any).google?.accounts?.id)
      await new Promise<void>((resolve, reject) => {
        const tag = document.createElement("script");
        tag.src = "https://accounts.google.com/gsi/client";
        tag.async = true;
        tag.onload = () => resolve();
        tag.onerror = () =>
          reject(Error("O Google não carregou. Verifique sua conexão."));
        document.head.append(tag);
      });
    const { nonce } = await api("googleStart");
    const gis = (window as any).google.accounts.id;
    gis.initialize({
      client_id: client,
      nonce,
      auto_select: false,
      callback: ({ credential }: { credential: string }) =>
        job.run(async () => {
          const result = await api("googleVerify", { credential });
          if (result.proof) setStep(result);
          else await finish(result);
        }),
    });
    if (host.current) {
      host.current.replaceChildren();
      gis.renderButton(host.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        locale: "pt_BR",
        width: Math.min(315, host.current.clientWidth || 260),
      });
    }
    setLoaded(true);
  }
  return (
    <div className="googleEntry stack">
      {!loaded && (
        <button
          className="btn line wide"
          type="button"
          disabled={job.busy}
          onClick={() => job.run(begin)}
        >
          Continuar com o Google
        </button>
      )}
      <div ref={host} />
      <small>
        Ao continuar, você abre o login do Google e compartilha nome e e-mail
        com a escola.
      </small>
      {!step && job.note}
      {step && (
        <Modal
          title="Complete seu cadastro"
          close={() => {
            setStep(null);
            setLoaded(false);
            host.current?.replaceChildren();
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              job.run(async () =>
                finish(
                  await api("googleComplete", { ...data, proof: step.proof }),
                ),
              );
            }}
          >
            <p>E-mail verificado • {step.email}</p>
            <IdentityFields name={step.name} />
            <Acceptance />
            {job.note}
            <button disabled={job.busy} className="btn yellow">
              Concluir cadastro
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
export function Account({ v }: { v: View }) {
  const job = useJob();
  return (
    <section className="wrap page selfservice">
      <h1>Minha conta</h1>
      <p>{v.user!.email}</p>
      <form
        className="stack surface panel"
        onSubmit={(ev) => {
          ev.preventDefault();
          const b = Object.fromEntries(new FormData(ev.currentTarget));
          job.run(async () => {
            await api("profile", b);
            job.setOk("Cadastro atualizado.");
          });
        }}
      >
        <IdentityFields person={v.identity} />
        <small>
          Use seus dados completos para solicitar certificados. Se precisar
          corrigir o CPF após um pedido, fale com a escola.
        </small>
        {job.note}
        <button className="btn" disabled={job.busy}>
          Salvar alterações
        </button>
      </form>
      <section className="stack surface panel">
        <h2>Privacidade e acesso</h2>
        <p>
          Para solicitar cópia, correção ou exclusão dos seus dados, escreva
          pelo e-mail da sua conta. Evite enviar documentos por e-mail.
        </p>
        <a
          className="link"
          href={
            "mailto:" + v.school.privacy + "?subject=Dados%20pessoais%20EPREST"
          }
        >
          {v.school.privacy}
        </a>
        <div className="spread">
          <a className="link" href="/cookies">
            Cookies e preferências
          </a>
          <button
            className="btn line"
            onClick={() => job.run(async () => show(await api("logout")))}
          >
            Sair da conta
          </button>
        </div>
      </section>
    </section>
  );
}
const editTicket = (t?: Ticket) =>
  !t?.hasdata || t.status === "Aguardando correção";
export function CertificateLink({ v, e }: { v: View; e: Enroll }) {
  const t = v.tickets.find(
    (t) => t.enrollment === e.id && t.kind === "Certificado",
  );
  if (!e.completed || e.status !== "active") return null;
  return (
    <a className="link row certLink" href={"/portal/certificados/" + e.id}>
      <FileCheck2 size={18} />
      {t
        ? editTicket(t)
          ? "Completar solicitação"
          : "Acompanhar certificado"
        : "Solicitar certificado"}
    </a>
  );
}
export function Certificates({ v }: { v: View }) {
  const job = useJob();
  const done = v.mine.filter((e) => e.completed && e.status === "active");
  const id = v.path[2],
    e = done.find((e) => e.id === id);
  const ticket = (e: Enroll) =>
    v.tickets.find((t) => t.kind === "Certificado" && t.enrollment === e.id);
  if (!id)
    return (
      <div className="stack">
        <h2>Certificados</h2>
        <p>
          Escolha um curso concluído para fazer o pedido ou consultar a resposta
          da escola. A EPREST cuida da emissão e da entrega fora do portal.
        </p>
        {!done.length && (
          <Empty>Assim que concluir um curso, ele aparecerá aqui.</Empty>
        )}
        {done.map((e) => {
          const t = ticket(e);
          return (
            <div className="surface panel certRow" key={e.id}>
              <img src={e.course.cover} alt="" />
              <div className="grow">
                <small>{t?.status || "Disponível para solicitação"}</small>
                <h3>{e.course.title}</h3>
                <p>Conclusão em {when(e.completed!)}</p>
                {t?.answer && <p className="notice">{t.answer}</p>}
              </div>
              <CertificateLink v={v} e={e} />
            </div>
          );
        })}
      </div>
    );
  if (!e)
    return (
      <Empty>
        Certificado indisponível. Confira os requisitos do curso em Meus cursos.
      </Empty>
    );
  const t = ticket(e);
  const demo = v.demo && v.user?.id === "aluno" && !v.identity?.cpf;
  const profile = demo
    ? {
        name: v.user!.name,
        cpf: "52998224725",
        phone: "11999990002",
        birth: "1990-08-10",
      }
    : v.identity;
  function request(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.currentTarget));
    job.run(async () => show(await api("certificate", { ...d, id: e!.id })));
  }
  return (
    <section className="selfservice stack">
      <a className="link" href="/portal/certificados">
        ← Meus certificados
      </a>
      <h2>
        {editTicket(t) ? "Solicitar certificado" : "Acompanhar solicitação"}
      </h2>
      <div className="certificateBand row">
        <BadgeCheck size={34} />
        <div>
          <h3>{e.course.title}</h3>
          <small>Concluído em {when(e.completed!)}</small>
        </div>
      </div>
      {t && (
        <div className="surface panel stack">
          <strong>
            {t.status} · Pedido de {when(t.created)}
          </strong>
          {t.answer && <p>{t.answer}</p>}
          {t.hasdata && <PrivateData t={t} />}
        </div>
      )}
      {editTicket(t) && (
        <form className="surface panel stack" onSubmit={request}>
          <p>
            Confira a grafia do nome e os dados do documento. O curso e a data
            de conclusão vêm da matrícula. Ao enviar, você também atualiza seu
            cadastro.
          </p>
          {v.demo && (
            <p className="notice warn">
              {demo
                ? "Os dados de exemplo já estão preenchidos. Confira e simule o pedido sem usar seus dados reais."
                : "Demonstração. Use dados fictícios. Não haverá emissão real."}
            </p>
          )}
          <IdentityFields person={profile} />
          <div className="identityPair">
            <Field label="Data de nascimento">
              <input
                required
                type="date"
                name="birth"
                min="1900-01-01"
                max={
                  e.completed!.slice(0, 10) < today()
                    ? e.completed!.slice(0, 10)
                    : today()
                }
                defaultValue={profile?.birth || ""}
              />
            </Field>
            <Field label="E-mail cadastrado">
              <input value={v.user!.email} readOnly />
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" name="confirm" required />
            <span>
              Conferi os dados e solicito a análise pela equipe da EPREST. A
              emissão ocorre fora do site.
            </span>
          </label>
          <small>
            Consulte a{" "}
            <a className="link" href="/privacidade">
              política de privacidade
            </a>{" "}
            para saber como a escola trata esses dados.
          </small>
          {job.note}
          <button disabled={job.busy} className="btn yellow">
            Enviar solicitação
          </button>
        </form>
      )}
      {!editTicket(t) && <small>{certificateText}</small>}
    </section>
  );
}
export function PrivateData({ t }: { t: Ticket }) {
  const [data, set] = useState<Certificate | null>(null),
    job = useJob();
  if (!t.hasdata)
    return (
      <p>
        Pedido anterior à atualização. Oriente o aluno a completar os dados na
        página Certificados.
      </p>
    );
  return (
    <div className="privateBox">
      <button
        className="link row"
        disabled={job.busy}
        onClick={() =>
          data
            ? set(null)
            : job.run(async () => set((await api("reveal", { id: t.id })).data))
        }
        type="button"
      >
        {data ? <EyeOff size={17} /> : <Eye size={17} />}
        {data ? "Ocultar dados" : "Conferir dados do certificado"}
      </button>
      {data && (
        <dl>
          {[
            ["Nome completo", data.name],
            ["CPF", cpfMask(data.cpf)],
            ["Nascimento", data.birth.split("-").reverse().join("/")],
            ["Telefone", phoneMask(data.phone)],
            ["E-mail", data.email],
            ["Curso", data.course],
            ["Conclusão", when(data.completed)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {job.note}
    </div>
  );
}
export function AccountActions({
  p,
  me,
  demo,
}: {
  p: User;
  me: User;
  demo: boolean;
}) {
  const [blocking, dialog] = useState(false);
  const job = useJob(),
    [open, setOpen] = useState(false);
  if (p.demo || p.id === me.id || (me.role === "admin" && p.role !== "student"))
    return null;
  return (
    <div className="row">
      <button
        className="link"
        disabled={job.busy}
        onClick={() => {
          job.setError("");
          dialog(true);
        }}
      >
        {p.blocked ? "Reativar" : "Bloquear"}
      </button>
      <button className="link danger" onClick={() => setOpen(true)}>
        Excluir
      </button>
      {!open && !blocking && job.note}
      {blocking && (
        <Modal
          close={() => dialog(false)}
          title={p.blocked ? "Reativar conta?" : "Bloquear conta?"}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const mfa = new FormData(e.currentTarget).get("mfa");
              job.run(async () =>
                show(
                  await api("block", { id: p.id, previous: !!p.blocked, mfa }),
                ),
              );
            }}
          >
            <p>{p.email}</p>
            <small>
              {p.blocked
                ? "A pessoa poderá entrar de novo."
                : "O acesso será encerrado. As matrículas serão preservadas."}
            </small>
            {!demo && <MfaField />}
            {job.note}
            <button className="btn" disabled={job.busy}>
              Confirmar
            </button>
          </form>
        </Modal>
      )}
      {open && (
        <Modal close={() => setOpen(false)} title="Excluir conta?">
          <form
            className="stack"
            onSubmit={(ev) => {
              ev.preventDefault();
              const d = new FormData(ev.currentTarget);
              job.run(async () =>
                show(
                  await api("deleteAccount", {
                    id: p.id,
                    confirm: d.get("confirm"),
                    mfa: d.get("mfa"),
                  }),
                ),
              );
            }}
          >
            <p className="notice warn">
              A exclusão é permanente. A conta de {p.name}, as matrículas,
              provas, solicitações e o progresso serão removidos. Para impedir
              apenas o acesso, use Bloquear.
            </p>
            <Field label={"Digite " + p.email + " para confirmar"}>
              <input type="email" name="confirm" required autoComplete="off" />
            </Field>
            {!demo && <MfaField />}
            {job.note}
            <button className="btn destructive" disabled={job.busy}>
              Excluir definitivamente
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
