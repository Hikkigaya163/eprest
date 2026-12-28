import type { BookOption } from "@/lib/books/format";
export async function upload(file: File): Promise<BookOption[]> {
  if (!/\.html?$/i.test(file.name) || file.size > 4 * 1024 * 1024)
    throw Error("Selecione um HTML de até 4 MB.");
  const res = await fetch("/apostilas", {
    method: "POST",
    headers: { "x-eprest": "1", "Content-Type": "text/html" },
    body: file,
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(data.error || "Não foi possível converter a apostila.");
  return data;
}
export async function uploadBooks(
  files: File[],
  progress: (s: string) => void,
  add: (items: BookOption[]) => void,
) {
  if (files.length > 24) throw Error("Escolha até 24 apostilas por vez.");
  const items: BookOption[] = [];
  for (const [i, f] of files.entries()) {
    progress("Convertendo " + (i + 1) + " de " + files.length + " · " + f.name);
    try {
      const result = await upload(f);
      items.push(...result);
      add(result);
    } catch (e) {
      throw Error(
        f.name +
          " • " +
          (e instanceof Error ? e.message : "Falha ao enviar.") +
          (i
            ? " Os arquivos anteriores ficaram no Drive. Nenhum vínculo foi alterado."
            : ""),
      );
    }
  }
  progress("");
  return items;
}
