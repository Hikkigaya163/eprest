import "@fontsource-variable/montserrat";
import "./style.css";
import "./v2.css";
import "./v3.css";
import "./v4.css";
import "./v5.css";
import "./drive.css";
import "./studio.css";
import { headers } from "next/headers";
export const metadata = {
  title: "EPREST | Escola da Prevenção",
  description:
    "Cursos de segurança do trabalho, normas regulamentadoras, engenharia e formação profissional.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") || undefined;
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('eprest:theme')==='dark'?'dark':'light'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
