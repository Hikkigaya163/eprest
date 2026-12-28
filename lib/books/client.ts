export const readerChannel = "eprest:leitura:encerrar";
export function notifyLogout() {
  try {
    const channel = new BroadcastChannel(readerChannel);
    channel.postMessage("encerrar");
    channel.close();
  } catch {}
  // Nenhum código de leitura ou dado da conta é armazenado.
  try {
    localStorage.setItem(readerChannel, String(Date.now()));
    localStorage.removeItem(readerChannel);
  } catch {}
}
export class ReadingError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function readPost(
  data: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const r = await fetch("/leitura", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "x-eprest": "1" },
    body: JSON.stringify(data),
    signal,
    keepalive: data.action === "fechar",
    redirect: "error",
  });
  const result = await r.json();
  if (!r.ok)
    throw new ReadingError(
      r.status === 429
        ? "Muitas consultas. Aguarde um minuto e tente novamente."
        : result.error || "Acesso indisponível.",
      r.status,
    );
  return result;
}
