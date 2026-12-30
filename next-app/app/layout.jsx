import { GeistSans } from "geist/font/sans";
import "./style.css";
import "./v3.css";
export const metadata = {
  title: "Ivachuk TV • Comandos",
  description: "Encontre e copie os comandos do chat do Ivachuk.",
};
export default function Root({ children }) {
  return (
    <html lang="pt-BR" className={GeistSans.className}>
      <body>{children}</body>
    </html>
  );
}
