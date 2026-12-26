import "@fontsource-variable/montserrat";
import "./style.css";
import "./v2.css";
import "./v3.css";
export const metadata = {
  title: "EPREST | Escola da Prevenção",
  description:
    "Cursos de segurança do trabalho, normas regulamentadoras, engenharia e formação profissional.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script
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
