"use client";
import {
  createElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { BookOpen, ArrowLeft, AlertCircle, LoaderCircle } from "lucide-react";
import type { BookInfo } from "@/lib/books/format";
import { readPost, ReadingError, readerChannel } from "@/lib/books/client";
import { ArticleReader } from "./article-reader";

type Session = { info: BookInfo; grant: string };
const ended = "Sessão encerrada. Entre novamente pelo portal para continuar.";
// O componente só é registrado no documento que recebeu autorização.
// Evita reabrir a leitura em uma cópia estática. O controle de acesso é do servidor.
export function ProtectedView({ children }: { children: ReactNode }) {
  const host = useRef<HTMLElement>(null);
  const root = useRef<ShadowRoot | null>(null);
  const [mount, setMount] = useState<ShadowRoot | null>(null);
  useEffect(() => {
    if (!customElements.get("eprest-leitura"))
      customElements.define("eprest-leitura", class extends HTMLElement {});
    if (host.current)
      root.current ??= host.current.attachShadow({ mode: "closed" });
    setMount(root.current);
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && ["s", "p"].includes(e.key.toLowerCase()))
        e.preventDefault();
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, []);
  return createElement(
    "eprest-leitura",
    { ref: host, className: "eprest-html", style: { display: "none" } },
    mount && createPortal(children, mount),
  );
}
export function ReadingRoom({ home }: { home: string }) {
  const again =
    home === "/portal"
      ? "Volte à aula e clique em Abrir apostila para iniciar uma nova leitura."
      : "Volte ao editor do curso e abra a prévia da apostila novamente.";
  const [session, setSession] = useState<Session | null>(null);
  const [reason, setReason] = useState("");
  const [checking, setChecking] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const stop = useRef<(text: string) => void>(() => {});
  useEffect(() => {
    const ctrl = new AbortController();
    const parent = window.opener;
    let closed = false,
      started = false,
      grant = "",
      checkingId = 0,
      deadline = 0;
    let timer: ReturnType<typeof setTimeout>,
      expire: ReturnType<typeof setTimeout>;
    let channel: BroadcastChannel | undefined;
    // Preserva a rolagem da página enquanto confirma a sessão ao voltar à aba.
    const conceal = (hidden: boolean) => {
      if (!area.current) return;
      area.current.style.visibility = hidden ? "hidden" : "";
      area.current.inert = hidden;
    };
    function finish(msg: string) {
      if (closed) return;
      closed = true;
      conceal(true);
      checkingId++;
      clearTimeout(expire);
      clearTimeout(timer);
      ctrl.abort();
      if (grant && msg !== ended)
        void readPost({ action: "fechar", grant }).catch(() => {});
      grant = "";
      setSession(null);
      setReason(msg);
      setChecking(false);
    }
    stop.current = finish;
    function logout() {
      finish(ended);
    }
    function storage(e: StorageEvent) {
      if (e.key === readerChannel) logout();
    }
    function exit() {
      finish(again);
    }
    function offline() {
      finish("A conexão foi interrompida. " + again);
    }
    function restored(e: PageTransitionEvent) {
      if (e.persisted) exit();
    }
    function schedule(remaining: number, at: number) {
      const until = at + remaining;
      deadline = deadline ? Math.min(deadline, until) : until;
      clearTimeout(expire);
      expire = setTimeout(logout, Math.max(0, deadline - Date.now()));
    }
    function report(e: unknown) {
      if (closed) return;
      if (e instanceof ReadingError)
        finish(e.status === 401 ? ended : e.message);
      else offline();
    }
    async function verify() {
      if (closed || !grant || document.hidden) return;
      const index = ++checkingId;
      const at = Date.now();
      if (at >= deadline) return logout();
      clearTimeout(timer);
      try {
        const response = await readPost(
          { action: "verificar", grant },
          AbortSignal.any([ctrl.signal, AbortSignal.timeout(6500)]),
        );
        if (closed || index !== checkingId || document.hidden) return;
        schedule(response.remaining, at);
        if (Date.now() >= deadline) return logout();
        conceal(false);
        setChecking(false);
        timer = setTimeout(verify, 10000);
      } catch (e) {
        if (index === checkingId) report(e);
      }
    }
    function visible() {
      if (closed) return;
      if (document.hidden) {
        conceal(true);
        setChecking(true);
        checkingId++;
        clearTimeout(timer);
      } else if (grant) void verify();
    }
    async function accept(e: MessageEvent) {
      if (
        started ||
        closed ||
        !parent ||
        e.origin !== location.origin ||
        e.source !== parent
      )
        return;
      if (e.data?.type === "eprest:erro") return finish(e.data.reason || again);
      if (e.data?.type !== "eprest:abrir" || typeof e.data.ticket !== "string")
        return;
      started = true;
      window.removeEventListener("message", accept);
      window.opener = null;
      clearTimeout(timer);
      const at = Date.now();
      try {
        const result = await readPost(
          { action: "iniciar", ticket: e.data.ticket },
          AbortSignal.any([ctrl.signal, AbortSignal.timeout(12000)]),
        );
        if (closed) return;
        grant = result.grant;
        schedule(result.remaining, at);
        if (Date.now() >= deadline) return logout();
        setSession({ info: result.info, grant });
        if (document.hidden) {
          conceal(true);
          setChecking(true);
        } else {
          conceal(false);
          setChecking(false);
          timer = setTimeout(verify, 10000);
        }
      } catch (err) {
        report(err);
      }
    }
    try {
      channel = new BroadcastChannel(readerChannel);
      channel.onmessage = logout;
    } catch {}
    window.addEventListener("storage", storage);
    window.addEventListener("message", accept);
    window.addEventListener("pagehide", exit);
    window.addEventListener("pageshow", restored);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", visible);
    // O ciclo de montagem de desenvolvimento não deve enviar dois pedidos de abertura.
    queueMicrotask(() => {
      if (closed) return;
      if (!parent) return exit();
      parent.postMessage("eprest:leitor-pronto", location.origin);
      timer = setTimeout(exit, 30000);
    });
    return () => {
      closed = true;
      clearTimeout(timer);
      clearTimeout(expire);
      ctrl.abort();
      channel?.close();
      window.removeEventListener("storage", storage);
      window.removeEventListener("message", accept);
      window.removeEventListener("pagehide", exit);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [again]);
  return (
    <>
      <div ref={area} className="reading-window">
        {session && (
          <ProtectedView>
            <ArticleReader
              info={session.info}
              grant={session.grant}
              onDenied={(text) => stop.current(text)}
              close={() => {
                stop.current(again);
                window.close();
              }}
            />
          </ProtectedView>
        )}
      </div>
      {(!session || checking) && (
        <main className="reading-gate">
          <section>
            <div className="book-emblem">
              {reason ? (
                <AlertCircle />
              ) : (
                <LoaderCircle className="gate-spin" />
              )}
            </div>
            <h1>{reason ? "Leitura fechada" : "Verificando acesso…"}</h1>
            {reason && (
              <>
                <p role="alert">{reason}</p>
                <a href={reason === ended ? "/entrar" : home} className="btn">
                  <ArrowLeft />
                  {reason === ended
                    ? "Entrar novamente"
                    : home === "/portal"
                      ? "Voltar aos meus cursos"
                      : "Voltar aos cursos"}
                </a>
              </>
            )}
          </section>
        </main>
      )}
      <div className="reading-print">
        <BookOpen />A leitura da apostila está disponível somente no portal
        EPREST.
      </div>
    </>
  );
}
