import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { db, current, view } from "@/lib/db";
import { ReadingRoom } from "@/components/reader";
import { Site } from "@/components/site";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const [area, slug] = (await params).path || [];
  if (area === "apostila")
    return {
      title: "Apostila | EPREST",
      robots: { index: false, follow: false },
      referrer: "no-referrer" as const,
    };
  if (area !== "cursos-gratuitos") return {};
  let title = "Cursos gratuitos de segurança do trabalho | EPREST",
    description =
      "Estude no seu ritmo. Escolha um curso gratuito da Escola da Prevenção, acompanhe as aulas e consulte os resultados no portal.";
  if (slug) {
    const { q } = await db();
    const [c] = await q(
      "select v.content->>'title' as title,v.content->>'summary' as summary from courses c join versions v on v.cid=c.id and v.version=c.version where c.slug=$1 and not c.archived",
      [slug],
    );
    if (c) {
      title = c.title + " | Curso gratuito da EPREST";
      description = c.summary.slice(0, 200);
    }
  }
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "pt_BR",
      siteName: "EPREST",
    },
  };
}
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
  if (path[0] === "apostila") {
    if (path.length !== 1) notFound();
    if (!u) redirect("/entrar");
    return (
      <ReadingRoom home={u.role === "student" ? "/portal" : "/admin/cursos"} />
    );
  }
  if (["admin", "portal"].includes(path[0])) {
    if (!u)
      redirect("/entrar?voltar=" + encodeURIComponent("/" + path.join("/")));
    if (path[0] === "admin" && u.role === "student") redirect("/portal");
    if (path[0] === "portal" && u.role !== "student") redirect("/admin");
    if (
      path[0] === "admin" &&
      [
        "equipe",
        "auditoria",
        "emails",
        "configuracoes",
        "tags",
        "publicacao",
      ].includes(path[1]) &&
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
      "cursos-gratuitos",
      "admin",
      "portal",
      "entrar",
      "cadastro",
      "recuperar-senha",
      "a-escola",
      "empresas",
      "privacidade",
      "cookies",
      "termos",
      "conta",
    ].includes(path[0])
  )
    notFound();
  if (path[0] === "conta" && !u) redirect("/entrar");
  const data = await view(path, u);
  if (
    ["cursos", "cursos-gratuitos"].includes(path[0]) &&
    path[1] &&
    !data.courses.find((c) => c.slug === path[1])
  )
    notFound();
  const args = Object.fromEntries(
    Object.entries(url).filter(([, v]) => typeof v === "string"),
  ) as Record<string, string>;
  return <Site v={data} args={args} />;
}
