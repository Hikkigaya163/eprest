import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { current, view } from "@/lib/db";
import { Site } from "@/components/site";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const path = (await params).path || [],
    url = await searchParams;
  const u = await current((await cookies()).get("eprest")?.value);
  if (["admin", "portal"].includes(path[0])) {
    if (!u)
      redirect("/entrar?voltar=" + encodeURIComponent("/" + path.join("/")));
    if (path[0] === "admin" && u.role === "student") redirect("/portal");
    if (path[0] === "portal" && u.role !== "student") redirect("/admin");
    if (
      path[0] === "admin" &&
      ["equipe", "auditoria"].includes(path[1]) &&
      u.role !== "owner"
    )
      redirect("/admin");
  }
  if (["entrar", "cadastro", "recuperar-senha"].includes(path[0]) && u)
    redirect(u.role === "student" ? "/portal" : "/admin");
  if (
    path[0] &&
    ![
      "cursos",
      "admin",
      "portal",
      "entrar",
      "cadastro",
      "recuperar-senha",
      "a-escola",
      "empresas",
      "privacidade",
      "termos",
      "conta",
    ].includes(path[0])
  )
    notFound();
  if (path[0] === "conta" && !u) redirect("/entrar");
  const data = await view(path, u);
  if (
    path[0] === "cursos" &&
    path[1] &&
    !data.courses.find((c) => c.slug === path[1])
  )
    notFound();
  const args = Object.fromEntries(
    Object.entries(url).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  return <Site v={data} args={args} />;
}
