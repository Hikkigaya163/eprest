"use client";
import { notifyLogout } from "@/lib/books/client";
import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Clock3,
  Monitor,
  Users,
  Building2,
  ChevronDown,
  X,
} from "lucide-react";
import { tally, type Enroll, type Content } from "@/lib/model";
export async function api(action: string, body: Record<string, unknown> = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-eprest": "1" },
    body: JSON.stringify({ action, ...body }),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Falha ao salvar.");
  if (action === "logout" || r.headers.has("x-eprest-new-session"))
    notifyLogout();
  return result;
}
export function useJob() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [ok, setOk] = useState("");
  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    setError,
    setOk,
    note: error ? (
      <p className="notice error" role="alert">
        <AlertCircle />
        {error}
      </p>
    ) : ok ? (
      <p className="notice" role="status">
        <CheckCircle2 />
        {ok}
      </p>
    ) : null,
  };
}
export function show(r: any) {
  if (r.warning) alert(r.warning);
  if (r.go) location.assign(r.go);
  else location.reload();
}
export const when = (d: string) =>
  new Date(d).toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
export function Mode({ mode }: { mode: string }) {
  const Icon =
    mode === "Online" ? Monitor : mode === "Presencial" ? Building2 : Users;
  return (
    <span className="mode">
      <Icon size={15} />
      {mode}
    </span>
  );
}
export function Meta({ c }: { c: Content }) {
  return (
    <div className="meta">
      <span>
        <Clock3 />
        {c.duration}
      </span>
      <span>
        <BookOpen />
        {c.lessons.length} {c.lessons.length === 1 ? "aula" : "aulas"}
      </span>
    </div>
  );
}
export function Meter({ e }: { e: Enroll }) {
  const p = tally(e);
  return (
    <div className="meter">
      <div className="spread">
        <span>
          {p.done} de {p.total} aulas
        </span>
        <b>{p.pct}%</b>
      </div>
      <progress max="100" value={p.pct} aria-label="Progresso das aulas" />
    </div>
  );
}
export function Select({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} />
    </span>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="surface empty">{children}</div>;
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="spread">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          onClick={close}
          aria-label="Fechar"
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Brand() {
  return (
    <a className="brand" href="/" aria-label="EPREST, página inicial">
      <svg width="53" height="53" viewBox="0 0 54 54" aria-hidden="true">
        <path
          d="M27 2 49 10v14c0 12-9 22-22 28C14 46 5 36 5 24V10Z"
          fill="#092849"
        />
        <g fill="#ffbf25">
          <path d="M12 28q1-13 15-13t15 13H12Z" />
          <path
            d="M23 23V13H31V23"
            stroke="#092849"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect x="10" y="30" width="34" height="4" rx="2" />
        </g>
      </svg>
      <span>
        <strong>EPREST</strong>
        <small>Escola da Prevenção</small>
      </span>
    </a>
  );
}
export function MfaField() {
  return (
    <Field label="Código do seu autenticador">
      <input
        name="mfa"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        autoComplete="one-time-code"
        required
      />
      <small>
        Use um código novo de seis dígitos. Se acabou de entrar, aguarde o
        próximo.
      </small>
    </Field>
  );
}
