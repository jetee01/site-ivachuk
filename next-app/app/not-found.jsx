import { Brand } from "./common";
export default function Missing() {
  return (
    <main className="wrap lost">
      <Brand />
      <h1>404</h1>
      <h2>Essa página saiu do ar.</h2>
      <a href="/" className="primary">
        Voltar ao catálogo
      </a>
    </main>
  );
}
