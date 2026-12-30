"use client";
import { useEffect, useState, useRef } from "react";
import groups from "../categories.json";
import "./panel.css";

async function api(path, method = "GET", body) {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    headers: { "X-Painel": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

export default function Panel() {
  const [user, setUser] = useState(null),
    [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(true),
    [notice, setNotice] = useState("");
  const [search, setSearch] = useState(""),
    [group, setGroup] = useState("");
  const [target, setTarget] = useState(""),
    dialog = useRef(null);
  const admin = user && user.role !== "Visitante";
  async function load(message = "") {
    setBusy(true);
    try {
      const [me, list] = await Promise.all([
        api("/api/me"),
        api("/api/commands"),
      ]);
      setUser(me.user);
      setRows(list);
      setNotice(message);
    } catch {
      setUser(null);
      setRows(null);
      setNotice(
        "Falha ao consultar o painel. Verifique a conexão e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const reason = new URLSearchParams(location.search).get("erro");
    load(
      reason === "config"
        ? "Configure as credenciais da Twitch no Worker."
        : reason
          ? "Login cancelado ou expirado. Tente novamente."
          : "",
    );
    if (reason) history.replaceState(null, "", "/dashboard");
  }, []);
  async function save(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name =
      target ||
      "!" + fields.get("command").trim().replace(/^!/, "").toLowerCase();
    setBusy(true);
    try {
      await api("/api/commands", target ? "DELETE" : "POST", {
        name,
        category: fields.get("category"),
      });
      dialog.current.close();
      if (!target) {
        setSearch(name);
        setGroup("");
      }
      await load(name + (target ? " removido." : " adicionado."));
    } catch (e) {
      dialog.current.close();
      await load(
        e.status
          ? e.message
          : "Não foi possível confirmar a alteração. Confira a lista.",
      );
    }
  }
  function open(name = "") {
    dialog.current.querySelector("form").reset();
    setTarget(name);
    dialog.current.showModal();
  }
  const results = (rows || []).filter(
    (r) =>
      (!group || r.category === group) &&
      r.name.includes(search.trim().toLowerCase()),
  );
  return (
    <main>
      <nav>
        <a href="/" className="brand">
          <b>✦</b> IVACHUK<span>.TV</span>
        </a>
        <a href="/#comandos">Ver catálogo ↗</a>
      </nav>
      <section className="hero">
        <small>TWITCH　 /　 IVACHUK</small>
        <h1>Painel de comandos</h1>
        <p>
          {admin
            ? "Gerencie os comandos exibidos no site do canal."
            : user
              ? "Você tem acesso de leitura. Apenas moderadores e o streamer podem fazer alterações."
              : "Entre com a Twitch para verificar se você é moderador do canal."}
        </p>
        {user ? (
          <div className="profile">
            <strong>@{user.login}</strong>
            <span>{user.role}</span>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api("/auth/logout", "POST");
                  setUser(null);
                  setNotice("Você saiu do painel.");
                } catch {
                  setNotice("Falha ao sair. Tente novamente.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sair
            </button>
          </div>
        ) : (
          <a className="primary" href="/auth/login">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M4 1h19v14l-6 6h-5l-4 3v-3H2V5zm2 2v14h5v3l3-3h4l3-3V3zm5 4h2v6h-2zm5 0h2v6h-2z"
              />
            </svg>
            Entrar com a Twitch
          </a>
        )}
        <div className="symbol" aria-hidden="true">
          !
        </div>
      </section>
      <div role="status">{notice}</div>
      <header>
        <h2>
          Comandos <em>{rows?.length ?? "…"}</em>
        </h2>
        {admin && (
          <button disabled={busy} className="primary" onClick={() => open()}>
            ＋ Novo comando
          </button>
        )}
      </header>
      <div className="filters">
        <input
          type="search"
          placeholder="Buscar comando…"
          aria-label="Buscar comando"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filtrar categoria"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">Todas as categorias</option>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <button disabled={busy} onClick={() => load()}>
          ↻ Atualizar
        </button>
      </div>
      <article>
        {results.map((r) => (
          <div className="row" key={r.name}>
            <code>{r.name}</code>
            <span>{r.category}</span>
            {admin && (
              <button
                className="remove"
                disabled={busy}
                aria-label={"Remover " + r.name}
                onClick={() => open(r.name)}
              >
                Remover
              </button>
            )}
          </div>
        ))}
        {!results.length && (
          <p>
            {busy
              ? "Carregando…"
              : rows
                ? "Nenhum comando encontrado."
                : "Lista indisponível."}
          </p>
        )}
      </article>
      <dialog ref={dialog} aria-labelledby="title">
        <form key={target || "new"} onSubmit={save}>
          <h2 id="title">
            {target ? "Remover " + target + "?" : "Novo comando"}
          </h2>
          {target ? (
            <p>O comando deixará de aparecer no catálogo público.</p>
          ) : (
            <>
              <label>
                Nome
                <input
                  name="command"
                  required
                  pattern="!?[a-zA-Z0-9_]{1,32}"
                  title="Use até 32 letras sem acentos, números ou sublinhado."
                  placeholder="!discord"
                />
              </label>
              <label>
                Categoria
                <select name="category">
                  {groups.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <p>
                O comando será listado no site. Configure a resposta do chat no
                seu bot.
              </p>
            </>
          )}
          <footer>
            <button
              disabled={busy}
              type="button"
              onClick={() => dialog.current.close()}
            >
              Cancelar
            </button>
            <button disabled={busy} className={target ? "danger" : "primary"}>
              {target ? "Remover" : "Adicionar"}
            </button>
          </footer>
        </form>
      </dialog>
    </main>
  );
}
