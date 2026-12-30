"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  LayoutDashboard,
  Terminal,
  Shapes,
  History,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  Plus,
  Minus,
  ArrowRight,
  RefreshCw,
  Search,
  LayoutGrid,
  List,
  Copy,
  Check,
  Pencil,
  Trash2,
  X,
  Menu,
  ShieldCheck,
  Layers,
  AlertCircle,
  ChevronRight,
  Users as UsersIcon,
  LockKeyhole,
} from "lucide-react";
import {
  Brand,
  Profile,
  Category,
  Avatar,
  Hero,
  cats,
  colors,
  icons,
  api,
  twitch,
} from "./common";

const pages = [
  "Visão geral",
  "Comandos",
  "Categorias",
  "Histórico",
  "Configurações",
];
const symbols = [LayoutDashboard, Terminal, Shapes, History, Settings];
const verbs = { POST: "adicionou", PATCH: "editou", DELETE: "removeu" };
const fmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Cuiaba",
  dateStyle: "short",
  timeStyle: "short",
});
function Activity({ items, short = false }) {
  return (
    <div className="activity">
      {items.length === 0 ? (
        <div className="blank">
          <History />
          Nenhuma alteração registrada ainda.
        </div>
      ) : (
        items.map((e) => (
          <div key={e.id} className="event">
            <Avatar user={e} />
            <div className="min-w-0">
              <strong>{e.actor}</strong>{" "}
              <span className={e.action}>{verbs[e.action]}</span>{" "}
              <code>
                {e.old_name && e.old_name !== e.name ? e.old_name + " → " : ""}
                {e.name}
              </code>
              {!short && (
                <small>
                  {e.old_category && e.old_category !== e.category
                    ? e.old_category + " → "
                    : ""}
                  {e.category}
                </small>
              )}
            </div>
            <time>{fmt.format(e.at_ms)}</time>
          </div>
        ))
      )}
    </div>
  );
}
function Modal({ editor, close, save, saving }) {
  const ref = useRef(null),
    del = editor.method === "DELETE";
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modalTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !saving) close();
      }}
    >
      <motion.form
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={save}
      >
        <div className="line">
          <h2 id="modalTitle">
            {del
              ? "Remover comando?"
              : editor.method === "PATCH"
                ? "Editar comando"
                : "Novo comando"}
          </h2>
          <button
            type="button"
            disabled={saving}
            aria-label="Fechar"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {del ? (
          <p>
            O comando <b>{editor.name}</b> deixará de aparecer no catálogo
            público.
          </p>
        ) : (
          <>
            <label>
              Nome do comando
              <input
                autoFocus
                name="name"
                required
                maxLength={33}
                placeholder="!discord"
                defaultValue={editor.name}
              />
            </label>
            <label>
              Categoria
              <select name="category" defaultValue={editor.category}>
                {cats.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <p>
              Esta alteração vale para o catálogo. As respostas do chat são
              configuradas no bot.
            </p>
          </>
        )}
        {editor.issue && (
          <p className="DELETE" role="alert">
            {editor.issue}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button
            className="ghost"
            type="button"
            disabled={saving}
            onClick={close}
          >
            Cancelar
          </button>
          <button className={del ? "danger" : "primary"} disabled={saving}>
            {saving ? "Salvando…" : del ? "Remover" : "Salvar comando"}
          </button>
        </div>
      </motion.form>
    </dialog>
  );
}
export default function Site({ panel = false }) {
  const [user, setUser] = useState(null),
    [channel, setChannel] = useState(null),
    [rows, setRows] = useState(null),
    [audit, setAudit] = useState(null);
  const [view, setView] = useState(panel ? 0 : 1),
    [small, setSmall] = useState(false),
    [drawer, setDrawer] = useState(false);
  const [mode, setMode] = useState("grid"),
    [compact, setCompact] = useState(false),
    [auto, setAuto] = useState(true),
    [reduce, setReduce] = useState(false);
  const [q, setQ] = useState(""),
    [cat, setCat] = useState(""),
    [permission, setPermission] = useState("all");
  const [toast, setToast] = useState(null),
    [copied, setCopied] = useState(""),
    [editor, setEditor] = useState(null),
    [saving, setSaving] = useState(false),
    [busy, setBusy] = useState(true);
  const [problem, setProblem] = useState(""),
    [moreBusy, setMoreBusy] = useState(false);
  const timer = useRef(),
    seq = useRef(0);
  const admin = panel && ["Moderador", "Streamer"].includes(user?.role);
  const list = rows || [];
  const results = list.filter(
    (c) =>
      (!cat || c.category === cat) &&
      c.name.includes(q.toLowerCase().trim()) &&
      (permission === "all" || c.permission === permission),
  );
  function msg(text, bad = false) {
    clearTimeout(timer.current);
    setToast({ text, bad });
    timer.current = setTimeout(() => setToast(null), 3600);
  }
  function pref(key, v, setter) {
    setter(v);
    try {
      localStorage.setItem("iva-" + key, String(v));
    } catch {}
  }
  function go(i) {
    setView(i);
    setDrawer(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function filter(g) {
    setCat(g);
    setQ("");
    setPermission("all");
    go(1);
  }
  async function refresh(quiet = false) {
    const id = ++seq.current;
    if (!quiet) setBusy(true);
    const [r, u] = await Promise.allSettled([
      api("/api/commands"),
      api("/api/me"),
    ]);
    if (id !== seq.current) return;
    let issue = "";
    if (r.status === "fulfilled" && Array.isArray(r.value)) setRows(r.value);
    else issue = "Catálogo indisponível. Confira a conexão e tente atualizar.";
    const account = u.value?.user || null;
    if (u.status === "rejected")
      issue = "Falha ao consultar a sessão. Tente atualizar.";
    setUser(account);
    if (panel && ["Moderador", "Streamer"].includes(account?.role)) {
      try {
        const data = await api("/api/history");
        if (id === seq.current) setAudit(data);
      } catch {
        if (id === seq.current) setAudit(null);
        issue = "Histórico indisponível. Confira a migração 0002.sql no D1.";
      }
    } else {
      setAudit(null);
      setEditor(null);
      if (panel) setView((v) => ([0, 3].includes(v) ? 1 : v));
    }
    if (id === seq.current) {
      setProblem(issue);
      setBusy(false);
    }
  }
  async function stream() {
    try {
      setChannel(await api("/api/channel"));
    } catch {
      setChannel(null);
    }
  }
  useEffect(() => {
    try {
      const read = (k) => localStorage.getItem("iva-" + k);
      setMode(read("mode") === "list" ? "list" : "grid");
      setSmall(read("small") === "true");
      setCompact(read("compact") === "true");
      setReduce(read("reduce") === "true");
      setAuto(read("auto") !== "false");
    } catch {}
    const reason = new URLSearchParams(location.search).get("erro");
    if (reason) {
      msg(
        reason === "config"
          ? "Configure as credenciais da Twitch."
          : "Login cancelado ou expirado.",
        true,
      );
      history.replaceState(null, "", location.pathname);
    }
    refresh();
    stream();
    return () => {
      clearTimeout(timer.current);
      seq.current++;
    };
  }, []);
  useEffect(() => {
    function update() {
      if (!document.hidden && !editor && !moreBusy) {
        refresh(true);
        stream();
      }
    }
    const t = setInterval(() => {
      if (auto) update();
    }, 60000);
    window.addEventListener("focus", update);
    function escape(e) {
      if (e.key === "Escape") setDrawer(false);
    }
    window.addEventListener("keydown", escape);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", update);
      window.removeEventListener("keydown", escape);
    };
  }, [editor, auto, moreBusy]);
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      location.replace(panel ? "/dashboard" : "/");
    } catch {
      msg("Não foi possível sair. Tente novamente.", true);
    }
  }
  async function copy(name) {
    try {
      await navigator.clipboard.writeText(name);
    } catch {
      const tmp = document.createElement("textarea");
      tmp.value = name;
      document.body.append(tmp);
      tmp.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      tmp.remove();
      if (!ok) {
        msg("Selecione o comando e copie manualmente.", true);
        return;
      }
    }
    setCopied(name);
    msg(name + " copiado!");
    setTimeout(() => setCopied((v) => (v === name ? "" : v)), 1600);
  }
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget),
      { method } = editor;
    const name =
      method === "DELETE"
        ? editor.name
        : "!" +
          form
            .get("name")
            .trim()
            .replace(/^!/, "")
            .normalize("NFC")
            .toLowerCase();
    if (!/^![\p{L}\p{N}_]{1,32}$/u.test(name))
      return setEditor({
        ...editor,
        issue: "Use de 1 a 32 letras, números ou sublinhados depois do !.",
      });
    setSaving(true);
    try {
      await api("/api/commands", method, {
        name,
        category: form.get("category"),
        previous: editor.name,
        previousCategory: editor.category,
      });
      setEditor(null);
      setQ("");
      setCat("");
      msg(
        name +
          { POST: " adicionado.", PATCH: " atualizado.", DELETE: " removido." }[
            method
          ],
      );
      await refresh(true);
    } catch (e) {
      if ([401, 403].includes(e.status)) {
        setEditor(null);
        msg(e.message, true);
        await refresh();
      } else
        setEditor({
          ...editor,
          issue: e.status
            ? e.message
            : "Falha na conexão. Confira a lista antes de tentar novamente.",
        });
    } finally {
      setSaving(false);
    }
  }
  async function more() {
    setMoreBusy(true);
    const id = seq.current;
    try {
      const d = await api("/api/history?before=" + audit.items.at(-1).id);
      if (seq.current === id)
        setAudit({ ...d, items: [...audit.items, ...d.items] });
    } catch {
      msg("Não foi possível buscar o histórico.", true);
    } finally {
      setMoreBusy(false);
    }
  }
  const stats = [
    ["Comandos", rows?.length, Terminal],
    ["Categorias", cats.length, Layers],
    ["Adicionados hoje", audit?.stats.added, Plus],
    ["Removidos hoje", audit?.stats.removed, Minus],
  ];
  const sections = admin ? [0, 1, 2, 3, 4] : [1, 2, 4];
  const profile = <Profile {...{ user, panel, logout }} />;
  const refreshBtn = (
    <button
      className="ghost refresh"
      title="Atualizar"
      aria-label="Atualizar"
      disabled={busy}
      onClick={() => {
        refresh();
        stream();
      }}
    >
      <RefreshCw className={busy ? "spin" : ""} />
    </button>
  );
  const add = admin && (
    <button
      className="primary"
      onClick={() => setEditor({ method: "POST", category: cat || cats[0] })}
    >
      <Plus />
      Novo comando
    </button>
  );
  const categories = (
    <div className="groups">
      {cats.map((g, i) => {
        const n = list.filter((c) => c.category === g).length,
          Icon = icons[i];
        return (
          <button
            key={g}
            onClick={() => filter(g)}
            style={{ "--tone": colors[i] }}
          >
            <Icon />
            <span>
              {g}
              <span className="bar">
                <span
                  style={{ width: (100 * n) / Math.max(1, list.length) + "%" }}
                />
              </span>
            </span>
            <b>{n}</b>
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
  return (
    <MotionConfig reducedMotion={reduce ? "always" : "user"}>
      <div
        className={[
          panel ? "panel" : "public",
          small ? "small" : "",
          compact ? "compact" : "",
          reduce ? "reduce" : "",
        ].join(" ")}
      >
        {panel ? (
          <>
            {drawer && (
              <button
                aria-label="Fechar menu"
                className="shade"
                onClick={() => setDrawer(false)}
              />
            )}
            <aside className={drawer ? "drawer" : ""}>
              <Brand />
              <div className="sideLabel">PAINEL DO CANAL</div>
              {sections.map((i) => {
                const I = symbols[i];
                return (
                  <button
                    key={i}
                    className={i === view ? "selected" : ""}
                    onClick={() => go(i)}
                    title={pages[i]}
                  >
                    <I />
                    <span>{pages[i]}</span>
                  </button>
                );
              })}
              <div className="spacer" />
              <a href="/" title="Catálogo público">
                <ExternalLink />
                <span>Catálogo público</span>
              </a>
              {user && (
                <button onClick={logout} title="Sair">
                  <LogOut />
                  <span>Sair</span>
                </button>
              )}
              <button
                className="sideFold"
                onClick={() => pref("small", !small, setSmall)}
                title={small ? "Expandir menu" : "Recolher menu"}
              >
                {small ? <PanelLeftOpen /> : <PanelLeftClose />}
                <span>Recolher menu</span>
              </button>
            </aside>
            <header>
              <div className="line">
                <button
                  className="mobile"
                  aria-label="Abrir menu"
                  onClick={() => setDrawer(true)}
                >
                  <Menu />
                </button>
                <div className="crumb">
                  <span className="desktop">
                    Ivachuk TV <ChevronRight />
                  </span>
                  {pages[view]}
                </div>
                {user && (
                  <span className={"desktop role " + user.role}>
                    <ShieldCheck />
                    {user.role}
                  </span>
                )}
                {profile}
              </div>
            </header>
          </>
        ) : (
          <header>
            <div className="line wrap">
              <Brand />
              <nav>
                <a href="#comandos">Comandos</a>
                <a href={twitch} target="_blank" rel="noreferrer">
                  Twitch <ExternalLink />
                </a>
              </nav>
              <a href="/dashboard" className="panelLink">
                <LayoutDashboard />
                Painel
              </a>
              {profile}
            </div>
          </header>
        )}
        <main className="wrap">
          {!panel && <Hero channel={channel} />}
          {problem && (
            <div className="warning" role="alert">
              <AlertCircle />
              {problem}
            </div>
          )}
          {panel && !admin && !busy && (
            <div className="readOnly">
              <LockKeyhole />
              {user
                ? "Acesso de leitura. A edição é exclusiva do streamer e da moderação."
                : "Entre com a Twitch para verificar seu acesso de moderador."}
            </div>
          )}
          {panel && (
            <div className="line title">
              <div>
                <h1>{pages[view]}</h1>
                <p>
                  {
                    [
                      "Atividade do canal e mudanças no catálogo.",
                      admin
                        ? "Gerencie o catálogo público do canal."
                        : "Consulte o catálogo público do canal.",
                      "Selecione uma categoria para ver os comandos.",
                      "Alterações no catálogo • Horário de Cuiabá",
                      "Preferências salvas neste navegador.",
                    ][view]
                  }
                </p>
              </div>
              <div className="flex gap-2">
                {refreshBtn}
                {view < 2 && add}
              </div>
            </div>
          )}
          <motion.div key={view} initial={false} animate={{ opacity: 1 }}>
            {view === 0 &&
              (admin ? (
                <>
                  <div className="stats">
                    {stats.map(([label, n, I], i) => (
                      <section key={label}>
                        <span>
                          <I />
                        </span>
                        <p>{label}</p>
                        <b>{n ?? "—"}</b>
                      </section>
                    ))}
                  </div>
                  <div className="overview">
                    <section className="box">
                      <div className="line">
                        <h2>Atividade recente</h2>
                        <button onClick={() => go(3)}>
                          Ver tudo <ArrowRight />
                        </button>
                      </div>
                      {audit && (
                        <Activity items={audit.items.slice(0, 6)} short />
                      )}
                    </section>
                    <section className="box">
                      <div className="line">
                        <h2>Por categoria</h2>
                        <button
                          onClick={() => go(2)}
                          aria-label="Todas as categorias"
                        >
                          <ArrowRight />
                        </button>
                      </div>
                      {categories}
                    </section>
                  </div>
                </>
              ) : (
                <div className="blank">Verificando acesso…</div>
              ))}
            {view === 1 && (
              <section id="comandos">
                {!panel && (
                  <div className="line title">
                    <h2>
                      Catálogo <em>{rows?.length ?? "…"}</em>
                    </h2>
                    {refreshBtn}
                  </div>
                )}
                <div className="tools">
                  <label className="search">
                    <Search />
                    <input
                      aria-label="Buscar comando"
                      type="search"
                      placeholder="Buscar comando…"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Disponibilidade"
                    value={permission}
                    onChange={(e) => setPermission(e.target.value)}
                  >
                    <option value="all">Todos os status</option>
                    <option value="Everyone">Liberados para todos</option>
                  </select>
                  <div className="toggle">
                    {[
                      ["grid", "Cards", LayoutGrid],
                      ["list", "Tabela", List],
                    ].map(([v, l, I]) => (
                      <button
                        key={v}
                        aria-label={l}
                        title={l}
                        aria-pressed={mode === v}
                        onClick={() => pref("mode", v, setMode)}
                      >
                        <I />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pills">
                  {["", ...cats].map((g, i) => {
                    const I = i ? icons[i - 1] : Layers;
                    return (
                      <button
                        key={g}
                        aria-pressed={cat === g}
                        onClick={() => setCat(g)}
                      >
                        <I />
                        {g || "Todas"}
                        <span>
                          {g
                            ? list.filter((c) => c.category === g).length
                            : list.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {cat || q ? (
                  <div className="line count">
                    {results.length} de {list.length} comandos
                    <button onClick={() => filter("")}>
                      Limpar filtros <X />
                    </button>
                  </div>
                ) : null}
                {results.length ? (
                  <div
                    className={"catalog " + mode}
                    role={mode === "list" ? "table" : "list"}
                    aria-label="Comandos"
                  >
                    {mode === "list" && (
                      <div className="row labels" role="row">
                        {["Comando", "Categoria", "Permissão", "Ações"].map(
                          (l) => (
                            <span role="columnheader" key={l}>
                              {l}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                    {results.map((c) => (
                      <article
                        key={c.name}
                        role={mode === "list" ? "row" : "listitem"}
                        className="row"
                      >
                        <code role={mode === "list" ? "cell" : undefined}>
                          {c.name}
                        </code>
                        <div role={mode === "list" ? "cell" : undefined}>
                          <Category name={c.category} />
                        </div>
                        <small role={mode === "list" ? "cell" : undefined}>
                          <UsersIcon />
                          Todos
                        </small>
                        <div
                          className="actions"
                          role={mode === "list" ? "cell" : undefined}
                        >
                          <button
                            title="Copiar"
                            aria-label={"Copiar " + c.name}
                            onClick={() => copy(c.name)}
                          >
                            {copied === c.name ? (
                              <Check className="POST" />
                            ) : (
                              <Copy />
                            )}
                          </button>
                          {admin && (
                            <>
                              <button
                                title="Editar"
                                aria-label={"Editar " + c.name}
                                onClick={() =>
                                  setEditor({ ...c, method: "PATCH" })
                                }
                              >
                                <Pencil />
                              </button>
                              <button
                                title="Remover"
                                aria-label={"Remover " + c.name}
                                onClick={() =>
                                  setEditor({ ...c, method: "DELETE" })
                                }
                              >
                                <Trash2 />
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="blank">
                    <Search />
                    {busy
                      ? "Carregando comandos…"
                      : rows
                        ? "Nenhum comando encontrado."
                        : "Catálogo indisponível."}
                  </div>
                )}
              </section>
            )}
            {view === 2 && <section className="box">{categories}</section>}
            {view === 3 && admin && audit && (
              <section className="box">
                <Activity items={audit.items} />
                {audit.more && (
                  <button disabled={moreBusy} className="ghost" onClick={more}>
                    Carregar mais
                  </button>
                )}
              </section>
            )}
            {view === 4 && (
              <section className="box prefs">
                {[
                  [
                    "Atualização automática",
                    "Atualiza os dados a cada minuto com a página visível.",
                    "auto",
                    auto,
                    setAuto,
                  ],
                  [
                    "Visual compacto",
                    "Reduz o espaçamento entre comandos.",
                    "compact",
                    compact,
                    setCompact,
                  ],
                  [
                    "Reduzir animações",
                    "Simplifica os efeitos de transição.",
                    "reduce",
                    reduce,
                    setReduce,
                  ],
                ].map(([l, d, key, v, f]) => (
                  <label key={l}>
                    <span>
                      <strong>{l}</strong>
                      <small>{d}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={v}
                      onChange={() => pref(key, !v, f)}
                    />
                  </label>
                ))}
                <label>
                  Visualização dos comandos
                  <select
                    value={mode}
                    onChange={(e) => pref("mode", e.target.value, setMode)}
                  >
                    <option value="grid">Cards</option>
                    <option value="list">Tabela</option>
                  </select>
                </label>
              </section>
            )}
          </motion.div>
          <footer className="line">
            <span>Ivachuk TV · 2.0</span>
            <a href={panel ? "/" : "/dashboard"}>
              {panel ? "Catálogo público" : "Painel de moderação"}{" "}
              <ArrowRight />
            </a>
          </footer>
        </main>
        {editor && admin && (
          <Modal {...{ editor, close: () => setEditor(null), save, saving }} />
        )}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              className={"toast " + (toast.bad ? "bad" : "")}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              {toast.bad ? <AlertCircle /> : <Check />}
              {toast.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
