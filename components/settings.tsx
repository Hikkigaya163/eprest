"use client";
import { useRouter } from "next/navigation";
import { MfaField } from "./ui";
import { useState, type FormEvent } from "react";
import { Check, Mail, Plus, RefreshCw, Tag as TagIcon } from "lucide-react";
import { api, Field, Empty, show, useJob, when } from "./ui";
import {
  defaults,
  kinds,
  mailDefs,
  mandatory,
  renderMail,
  phoneMask,
  type MailKind,
  type MailItem,
  type Settings,
} from "@/lib/shared";
import type { View, Course } from "@/lib/model";

export function Tags({ v, search }: { v: View; search: string }) {
  const job = useJob();
  const list = v.tags.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()),
  );
  const save = (e: FormEvent<HTMLFormElement>, id?: string) => {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get("name");
    job.run(async () => show(await api("tag", { id, name })));
  };
  return (
    <div className="stack">
      <p>
        As tags aparecem na busca, nos filtros e nas páginas dos cursos. Ao
        renomear uma tag, a atualização vale para todos os cursos associados.
      </p>
      <form className="surface panel row" onSubmit={(e) => save(e)}>
        <div className="grow">
          <Field label="Nova tag">
            <input
              name="name"
              required
              maxLength={45}
              placeholder="Ex. Trabalho em altura"
            />
          </Field>
        </div>
        <button className="btn" disabled={job.busy}>
          <Plus />
          Criar tag
        </button>
      </form>
      {job.note}
      <div className="rows surface">
        {list.map((t) => {
          const n = v.courses.filter((c) => c.tags.includes(t.id)).length;
          return (
            <form key={t.id} className="item" onSubmit={(e) => save(e, t.id)}>
              <TagIcon size={20} />
              <div className="grow">
                <Field label={"Tag · " + n + (n === 1 ? " curso" : " cursos")}>
                  <input
                    name="name"
                    required
                    maxLength={45}
                    defaultValue={t.name}
                  />
                </Field>
              </div>
              <button className="btn line" disabled={job.busy}>
                Salvar nome
              </button>
              <button
                type="button"
                disabled={job.busy}
                className="link danger"
                onClick={() => {
                  if (
                    confirm(
                      "Excluir a tag “" +
                        t.name +
                        "” de todos os cursos? Os cursos e as matrículas serão mantidos.",
                    )
                  )
                    job.run(async () =>
                      show(await api("tag", { id: t.id, remove: true })),
                    );
                }}
              >
                Excluir
              </button>
            </form>
          );
        })}
      </div>
      {!list.length && <Empty>Nenhuma tag nesta lista.</Empty>}
    </div>
  );
}
export function TagSelect({
  v,
  c,
  change,
}: {
  v: View;
  c: { tags: string[] };
  change: (tags: string[]) => void;
}) {
  return (
    <div className="stack">
      <strong>Tags do curso</strong>
      <div className="row">
        {v.tags.map((t) => {
          const picked = c.tags.includes(t.id);
          return (
            <button
              type="button"
              key={t.id}
              className={"tagChoice" + (picked ? " picked" : "")}
              aria-pressed={picked}
              onClick={() =>
                change(
                  picked ? c.tags.filter((i) => i !== t.id) : [...c.tags, t.id],
                )
              }
            >
              {picked && <Check size={15} />}
              {t.name}
            </button>
          );
        })}
      </div>
      {!v.tags.length && (
        <small>
          O Owner pode cadastrar tags no painel. Salve o rascunho antes de sair
          da edição.
        </small>
      )}
      {v.user!.role === "owner" && (
        <a className="link" href="/admin/tags" target="_blank" rel="noreferrer">
          Gerenciar tags em nova aba ↗
        </a>
      )}
    </div>
  );
}
export function TagList({ v, c }: { v: View; c: Course }) {
  const tags = v.tags.filter((t) => c.tags?.includes(t.id));
  return tags.length ? (
    <div className="row tagList">
      {tags.map((t) => (
        <span key={t.id}>{t.name}</span>
      ))}
    </div>
  ) : null;
}
const example = {
  nome: "Marina Santos",
  codigo: "123456",
  assunto: "certificado",
  curso: "Comunicação de riscos",
  mensagem: "Sua solicitação está em análise.",
};
const statusLabels: Record<string, string> = {
  delivered: "Entregue",
  sent: "Enviado",
  bounced: "Devolvido",
  delivery_delayed: "Em atraso",
  failed: "Falhou",
  complained: "Marcado como spam",
  opened: "Aberto",
  clicked: "Link acessado",
  queued: "Na fila",
  suppressed: "Suprimido",
};
export function OwnerSettings({ v, tab }: { v: View; tab?: string }) {
  const router = useRouter();
  const info = v.settings!,
    mail = v.path[1] === "emails",
    job = useJob();
  const [s, set] = useState(info.settings),
    [rev, revision] = useState(info.revision),
    [key, changeKey] = useState(""),
    [remove, erase] = useState(false),
    source = info.source;
  const [page, go] = useState(tab === "Envios" ? "Envios" : "Conexão"),
    [kind, choose] = useState<MailKind>("register"),
    [dirty, mark] = useState(false);
  const [addresses, setAddresses] = useState(s.alerts.join(", "));
  const patch = (p: Partial<Settings>) => {
    set((s) => ({ ...s, ...p }));
    mark(true);
    job.setOk("");
  };
  function field(
    k:
      | "school"
      | "publicEmail"
      | "publicPhone"
      | "cnpj"
      | "privacy"
      | "whatsapp"
      | "greeting"
      | "contactTitle"
      | "contactNote"
      | "footer"
      | "google"
      | "from"
      | "sender"
      | "replyTo"
      | "inbox",
    label: string,
    type = "text",
    required = false,
  ) {
    return (
      <Field label={label}>
        <input
          type={type}
          autoComplete="off"
          required={required}
          value={s[k]}
          onChange={(ev) => patch({ [k]: ev.target.value })}
        />
      </Field>
    );
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const mfa = new FormData(e.currentTarget).get("mfa");
    const otp = e.currentTarget.elements.namedItem(
      "mfa",
    ) as HTMLInputElement | null;
    const alerts = addresses.split(/[\s,;]+/).filter(Boolean);
    job.run(async () => {
      const saved = await api("config", {
        settings: { ...s, alerts },
        revision: rev,
        mfa,
        key,
        removeKey: remove,
      });
      if (otp) otp.value = "";
      revision(saved.revision);
      mark(false);
      if (mail) {
        changeKey("");
        erase(false);
      }
      router.refresh();
      job.setOk(
        "Alterações salvas. As páginas usam os novos dados ao abrir ou recarregar.",
      );
    });
  }
  const item = s.templates[kind];
  const template = (data: Partial<typeof item>) =>
    patch({ templates: { ...s.templates, [kind]: { ...item, ...data } } });
  const preview = renderMail(item, example);
  return (
    <div className="settings stack">
      {mail && (
        <>
          <p>
            Somente o Owner pode configurar os endereços, editar as mensagens e
            ler a caixa de entrada. O Admin continua atendendo pelo painel de
            solicitações.
          </p>
          <div className="tabs">
            {["Conexão", "Modelos", "Envios", "Entrada"].map((t) => (
              <button
                key={t}
                aria-pressed={t === page}
                onClick={() => {
                  go(t);
                  job.setError("");
                  job.setOk("");
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <div className={"notice " + (!s.live || v.demo ? "warn" : "")}>
            <Mail />{" "}
            {v.demo
              ? "Demonstração • nenhum e-mail real é enviado ou lido."
              : s.live
                ? "Resend • envio real selecionado"
                : v.hosted
                  ? "Envios desativados. Ative e teste o remetente para liberar confirmações e recuperação de senha."
                  : "Teste local • os códigos aparecem no terminal."}
          </div>
        </>
      )}
      {mail && (page === "Envios" || page === "Entrada") ? (
        <MailConsole v={v} inbox={page === "Entrada"} dirty={dirty} />
      ) : (
        <form className="stack" onSubmit={save}>
          {!mail ? (
            <>
              <section className="surface panel stack">
                <h3>Identificação da escola</h3>
                <div className="pair">
                  {field(
                    "school",
                    "Razão social ou identificação pública",
                    "text",
                    true,
                  )}
                  {field("cnpj", "CNPJ")}
                </div>
                {field("privacy", "Atendimento de privacidade", "email", true)}
                <small>
                  Esses dados identificam o responsável nos termos, na
                  privacidade e no aviso de cookies. Confira a razão social
                  antes da publicação.
                </small>
              </section>
              <section className="surface panel stack">
                <h3>Rodapé e contato</h3>
                {field("footer", "Apresentação da escola", "text", true)}
                <div className="pair">
                  {field(
                    "contactTitle",
                    "Título da área de contato",
                    "text",
                    true,
                  )}
                  {field("contactNote", "Mensagem ou horário de atendimento")}
                  {field("publicEmail", "E-mail público", "email", true)}
                  {field("publicPhone", "Telefone com DDD", "tel")}
                </div>
                <small>
                  {s.publicEmail}{" "}
                  {s.publicPhone && " · " + phoneMask(s.publicPhone)}
                </small>
              </section>
              <section className="surface panel stack">
                <h3>WhatsApp</h3>
                {field("whatsapp", "Número com DDD", "tel")}
                {field("greeting", "Mensagem sugerida ao visitante")}
                <small>
                  Digite o número brasileiro com DDD. Salve em branco para
                  ocultar o botão no site inteiro.
                </small>
              </section>
              <section className="surface panel stack">
                <h3>Cadastro com o Google</h3>
                {field("google", "ID do cliente OAuth para aplicativo da Web")}
                <small>
                  Use uma origem autorizada no Google, com protocolo, endereço e
                  porta. Remova o ID para desativar. Na demonstração o login
                  externo fica desligado. Gestores usam senha e segundo fator.
                </small>
              </section>
            </>
          ) : page === "Conexão" ? (
            <>
              <section className="surface panel stack">
                <h3>Conexão com o Resend</h3>
                <small>Chave • {source}. A chave salva nunca é exibida.</small>
                <Field label="Nova chave de API">
                  <input
                    disabled={v.demo || remove}
                    type="password"
                    placeholder={
                      v.demo
                        ? "Disponível no modo privado"
                        : "Deixe vazio para manter a atual"
                    }
                    value={key}
                    autoComplete="new-password"
                    onChange={(e) => {
                      changeKey(e.target.value);
                      mark(true);
                    }}
                  />
                </Field>
                {source === "Painel" && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={remove}
                      onChange={(ev) => {
                        erase(ev.target.checked);
                        mark(true);
                        changeKey("");
                      }}
                    />
                    Remover a chave do painel ao salvar
                  </label>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    disabled={v.demo}
                    checked={s.live}
                    onChange={(ev) => patch({ live: ev.target.checked })}
                  />
                  Ativar envio e consulta reais
                </label>
                <div className="pair">
                  {field("sender", "Nome do remetente", "text", true)}
                  {field(
                    "from",
                    "Remetente em domínio verificado",
                    "email",
                    s.live,
                  )}
                  {field("replyTo", "Endereço para respostas", "email")}
                  {field("inbox", "Caixa de entrada no Resend", "email")}
                </div>
                <small>
                  Para receber respostas aqui, use a caixa configurada no Resend
                  como endereço de resposta. A leitura exige permissão de
                  recebimento no provedor. Não altere o MX de um domínio que já
                  recebe e-mail sem planejar a migração.
                </small>
                <Field label="Quem recebe os avisos internos">
                  <input
                    placeholder="gestao@exemplo.com, escola@exemplo.com"
                    value={addresses}
                    onChange={(e) => {
                      setAddresses(e.target.value);
                      mark(true);
                    }}
                  />
                </Field>
                <small>
                  Separe até dez e-mails por vírgula. Os avisos de certificado,
                  turma e dúvida não incluem CPF ou nascimento. Se deixar vazio,
                  acompanhe os pedidos no painel.
                </small>
              </section>
            </>
          ) : (
            <>
              <section className="surface panel stack">
                <Field label="Tipo de mensagem">
                  <select
                    value={kind}
                    onChange={(e) => choose(e.target.value as MailKind)}
                  >
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {mailDefs[k][0]}
                      </option>
                    ))}
                  </select>
                </Field>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    disabled={mandatory(kind)}
                    onChange={(e) => template({ enabled: e.target.checked })}
                  />
                  Ativo {mandatory(kind) && "· necessário para esta função"}
                </label>
                <Field label="Assunto">
                  <input
                    required
                    maxLength={170}
                    value={item.subject}
                    onChange={(e) => template({ subject: e.target.value })}
                  />
                </Field>
                <Field label="Corpo do e-mail">
                  <textarea
                    required
                    rows={6}
                    maxLength={6000}
                    value={item.text}
                    onChange={(e) => template({ text: e.target.value })}
                  />
                </Field>
                <small>
                  Campos disponíveis •{" "}
                  {
                    {
                      register: "{nome} {codigo}",
                      recover: "{nome} {codigo}",
                      password: "{nome}",
                      access: "{nome} {curso} {mensagem}",
                      certificate: "{nome} {curso}",
                      answer: "{nome} {curso} {mensagem}",
                      grade: "{nome}",
                      alert: "{assunto}",
                      role: "{nome} {mensagem}",
                      test: "texto livre",
                      reply: "{assunto} {mensagem}",
                    }[kind]
                  }
                </small>
                <button
                  className="link"
                  type="button"
                  onClick={() => template(defaults[kind])}
                >
                  Restaurar texto original deste modelo
                </button>
                <div className="mailPreview">
                  <small>Prévia com dados fictícios</small>
                  <h3>{preview.subject}</h3>
                  <p className="textbody">{preview.text}</p>
                </div>
              </section>
            </>
          )}
          {!v.demo && dirty && <MfaField />}
          {job.note}
          <div className="row">
            <button className="btn yellow" disabled={job.busy || !dirty}>
              Salvar alterações
            </button>
            {dirty && <small>Há alterações pendentes.</small>}
          </div>
        </form>
      )}
    </div>
  );
}
function MailConsole({
  v,
  inbox,
  dirty,
}: {
  v: View;
  inbox: boolean;
  dirty: boolean;
}) {
  const job = useJob(),
    [rows, setRows] = useState<MailItem[] | null>(null),
    [current, set] = useState<MailItem | null>(null),
    [states, status] = useState<Record<string, string>>({});
  const logs = v.settings!.logs;
  const sim = v.demo || !v.settings!.settings.live;
  if (v.hosted && sim)
    return (
      <p className="notice warn">
        Configure e ative o Resend na aba Conexão antes de usar esta área.
      </p>
    );
  if (dirty)
    return (
      <p className="notice warn">
        Salve as alterações na aba Conexão ou Modelos antes de testar.
      </p>
    );
  if (inbox)
    return (
      <section className="stack">
        <div className="spread">
          <h3>
            {sim
              ? "Entrada simulada"
              : v.settings!.settings.inbox || "Configure o endereço de entrada"}
          </h3>
          <button
            className="btn line"
            disabled={job.busy}
            onClick={() =>
              job.run(async () => {
                setRows((await api("mailInbox")).list);
                set(null);
              })
            }
          >
            <RefreshCw />
            Consultar entrada
          </button>
        </div>
        <small>
          Consulte as 30 mensagens mais recentes. O painel mostra apenas texto,
          sem anexos ou imagens remotas.
        </small>
        {job.note}
        {rows && rows.length === 0 && <Empty>Nenhuma mensagem recebida.</Empty>}
        {rows?.map((m) => (
          <div className="surface panel stack" key={m.id}>
            <div className="spread">
              <div>
                <h3>{m.subject}</h3>
                <small>
                  {m.from} · {when(m.created_at)}
                </small>
              </div>
              <button
                className="link"
                disabled={job.busy}
                onClick={() =>
                  job.run(async () =>
                    set((await api("mailInbox", { id: m.id })).list[0]),
                  )
                }
              >
                Abrir mensagem
              </button>
            </div>
            {current?.id === m.id && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = new FormData(e.currentTarget).get("text");
                  if (confirm("Responder para " + m.from + "?"))
                    job.run(async () => {
                      const r = await api("mailReply", { id: m.id, text });
                      set(null);
                      job.setOk(
                        r.live
                          ? "Resposta aceita pelo provedor."
                          : "Resposta simulada.",
                      );
                    });
                }}
              >
                <p className="textbody">{current.text}</p>
                <Field label="Resposta ao remetente">
                  <textarea required rows={5} name="text" maxLength={5000} />
                </Field>
                <button className="btn" disabled={job.busy}>
                  {sim ? "Simular resposta" : "Enviar resposta"}
                </button>
              </form>
            )}
          </div>
        ))}
      </section>
    );
  return (
    <div className="stack">
      <form
        className="surface panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const to = new FormData(e.currentTarget).get("to");
          job.run(async () => {
            const r = await api("mailTest", { to });
            job.setOk(
              r.live
                ? "Aceito pelo Resend. Atualize o histórico e confira a entrega."
                : "Envio simulado. Atualize o histórico para conferir.",
            );
          });
        }}
      >
        <Field label="Destinatário do teste">
          <input type="email" name="to" required defaultValue={v.user!.email} />
        </Field>
        {job.note}
        <button className="btn" disabled={job.busy}>
          {sim ? "Simular envio" : "Enviar teste"}
        </button>
      </form>
      <div className="spread">
        <h3>Últimos envios</h3>
        <a className="link" href="/admin/emails?aba=Envios">
          Atualizar histórico
        </a>
      </div>
      <small>
        O histórico guarda destinatário, horário e situação. Aceitação pelo
        provedor e entrega ao destinatário são etapas diferentes.
      </small>
      <div className="surface rows">
        {logs.map((log) => {
          const raw = states[log.id] || log.status;
          return (
            <div className="item" key={log.id}>
              <div className="grow">
                <b>{mailDefs[log.kind][0]}</b>
                <p>
                  {log.recipient} · {when(log.created)}
                </p>
              </div>
              <small>{statusLabels[raw] || raw}</small>
              {log.external && (
                <button
                  className="link"
                  disabled={job.busy}
                  onClick={() =>
                    job.run(async () =>
                      status({
                        ...states,
                        [log.id]: (await api("mailState", { id: log.id }))
                          .status,
                      }),
                    )
                  }
                >
                  Verificar entrega
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!logs.length && <Empty>Sem envios registrados.</Empty>}
    </div>
  );
}
