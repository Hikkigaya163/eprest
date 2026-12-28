"use client";
import { useState, useEffect, useRef } from "react";
import { BookOpen, ExternalLink, Eye } from "lucide-react";
import type { ReadingTarget } from "@/lib/books/format";
import { readPost, ReadingError } from "@/lib/books/client";

export function OpenBook({
  target,
  compact = false,
}: {
  target: ReadingTarget;
  compact?: boolean;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const clean = useRef<() => void>(() => {});
  useEffect(() => () => clean.current(), []);
  function launch() {
    setError("");
    const tab = window.open("/apostila", "_blank");
    if (!tab) {
      setError(
        "Permita a abertura de novas abas para este site e tente novamente.",
      );
      return;
    }
    const child = tab;
    setBusy(true);
    const ctrl = new AbortController();
    function finish() {
      clearTimeout(timeout);
      clearInterval(watch);
      window.removeEventListener("message", ready);
      ctrl.abort();
      setBusy(false);
    }
    const watch = setInterval(() => {
      if (child.closed) return finish();
      try {
        if (child.location.pathname === "/entrar") {
          finish();
          setError("Sua sessão terminou. Entre novamente e reabra a aula.");
        }
      } catch {
        finish();
      }
    }, 500);
    const timeout = setTimeout(() => {
      finish();
      if (!child.closed)
        setError("A abertura expirou. Confira seu login e tente de novo.");
    }, 30000);
    clean.current = finish;
    async function ready(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== child ||
        e.data !== "eprest:leitor-pronto"
      )
        return;
      window.removeEventListener("message", ready);
      try {
        const { ticket } = await readPost(
          { action: "preparar", ...target },
          ctrl.signal,
        );
        if (!child.closed)
          child.postMessage({ type: "eprest:abrir", ticket }, location.origin);
      } catch (err) {
        if (!ctrl.signal.aborted) {
          const reason =
            err instanceof ReadingError
              ? err.message
              : "Não foi possível abrir a apostila. Tente de novo.";
          setError(reason);
          if (!child.closed)
            child.postMessage({ type: "eprest:erro", reason }, location.origin);
        }
      } finally {
        finish();
      }
    }
    window.addEventListener("message", ready);
  }
  const preview = "preview" in target;
  return (
    <div className={preview ? "book-preview" : "open-book"}>
      {preview ? (
        <button
          type="button"
          className={compact ? "d-tool" : "link row"}
          aria-label="Prévia da apostila"
          title="Prévia da apostila"
          onClick={launch}
          disabled={busy}
        >
          <Eye size={17} />
          {!compact && (
            <>
              Prévia da apostila
              <ExternalLink size={15} />
            </>
          )}
        </button>
      ) : (
        <>
          <div className="book-emblem">
            <BookOpen size={27} />
          </div>
          <div>
            <strong>Leitura da aula</strong>
            <small>Abre em uma nova aba e salva onde você parou.</small>
          </div>
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={launch}
          >
            {busy ? "Abrindo…" : "Abrir apostila"}
            <ExternalLink size={16} />
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </div>
  );
}
