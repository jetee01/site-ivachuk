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
  cats as baseCats,
  colors as baseColors,
  icons as baseIcons,
  api,
  twitch,
} from "./common";

import {
  moreIcons,
  Personal,
  Numbers,
  Community,
  TagEditor,
  Appearance,
  Manage,
} from "./extras";
import { Star, ArrowUp, Lightbulb, Undo2, Power, Palette } from "lucide-react";
import { Rules, BotPanel } from "./bot";
import Central from "./central";
import Five, { Cards, Connect, Explore, match } from "./five";
import {
  Bot,
  RadioTower,
  ShoppingBag,
  Monitor,
  UsersRound,
  Video,
  Tv,
  ChartColumn,
  Shield,
  SlidersHorizontal,
  Shrink,
} from "lucide-react";
import { Tools, Changes, Six } from "./six";
const pages = [
  "Visão geral",
  "Comandos",
  "Categorias",
  "Histórico",
  "Configurações",
  "Comunidade",
  "Aparência",
  "Bot da Twitch",
  "Central da Live",
  "Recompensas",
  "Overlays OBS",
  "Equipe",
  "Transmissões",
  "Modo Streamer",
  "Desempenho",
  "Moderação",
  "Estúdio",
];
const symbols = [
  LayoutDashboard,
  Terminal,
  Shapes,
  History,
  Settings,
  Lightbulb,
  Palette,
  Bot,
  RadioTower,
  ShoppingBag,
  Monitor,
  UsersRound,
  Video,
  Tv,
  ChartColumn,
  Shield,
  SlidersHorizontal,
];
const verbs = { POST: "adicionou", PATCH: "editou", DELETE: "removeu" };
const fmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Cuiaba",
  dateStyle: "short",
  timeStyle: "short",
});
function Activity({ items, short = false, undo }) {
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
              <span className={e.action}>
                {e.state !== e.old_state && e.action === "PATCH"
                  ? e.state === 0
                    ? "desativou"
                    : "ativou"
                  : verbs[e.action]}
              </span>{" "}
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
            {undo && e.revision && (
              <button
                aria-label={"Desfazer " + e.name}
                title="Desfazer última alteração deste comando"
                onClick={() => undo(e.revision)}
              >
                <Undo2 />
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}
function Modal({ editor, close, save, saving, cats }) {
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
            <label>
              Descrição
              <input
                name="description"
                maxLength={180}
                defaultValue={editor.description}
                placeholder="Para que serve o comando?"
              />
            </label>
            <label>
              Exemplo de uso
              <input
                name="example"
                maxLength={100}
                defaultValue={editor.example}
                placeholder="!comando @pessoa"
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={editor.state !== 0}
              />{" "}
              Ativo no catálogo
            </label>
            <Rules editor={editor} />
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
  const [extra, setExtra] = useState({}),
    [personal, showMe] = useState(false),
    [fav, setFav] = useState(false),
    [selected, select] = useState([]),
    [top, showTop] = useState(false);
  const { theme = {}, stars = [], ideas = [], tags = [] } = extra;
  const cats = tags.length ? tags.map((t) => t.label) : baseCats;
  const icons = tags.length
    ? tags.map((t) => [...baseIcons, ...moreIcons][t.icon] || baseIcons[0])
    : baseIcons;
  const colors = tags.length ? tags.map((t) => t.color) : baseColors;
  async function send(path, body, note, method = "POST") {
    try {
      if (path) {
        const r = await api("/api/" + path, method, body);
        msg(
          r.skipped
            ? r.changed + " alterados, " + r.skipped + " ignorados."
            : note,
        );
      }
      select([]);
      if (path === "tag") setCat("");
      await refresh(true);
      return true;
    } catch (e) {
      msg(e.status ? e.message : "Falha na conexão.", true);
      return false;
    }
  }
  const undo = (id) =>
    confirm("Reverter a última alteração deste comando?") &&
    send("commands", { undo: id }, "Alteração revertida.", "PATCH");
  useEffect(() => {
    if (!panel) api("/api/count", "POST", {}).catch(() => {});
    function key(e) {
      if (
        !e.defaultPrevented &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        setTab5("");
        if (!panel) history.replaceState(null, "", "/");
        go(1);
        requestAnimationFrame(() => {
          const input = document.querySelector(".search input");
          input?.focus();
          input?.select();
          input?.scrollIntoView({ block: "center" });
        });
      }
    }
    const scroll = () => showTop(scrollY > 400);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  const admin = panel && ["Moderador", "Streamer"].includes(user?.role);
  const can = (k) => admin && user.rights?.includes(k);
  const edit5 = can("commands");
  const [tab5, setTab5] = useState("");
  useEffect(() => {
    if (!panel) {
      const v = new URLSearchParams(location.search).get("secao");
      if (["ranking", "clips", "agenda", "store"].includes(v)) setTab5(v);
    }
  }, [panel]);
  const list = rows || [];
  const results = list.filter(
    (c) =>
      (!fav || stars.includes(c.uid)) &&
      (!cat || c.category === cat) &&
      match(c, q) &&
      (permission === "all" ||
        (permission === "off" ? c.state === 0 : c.state === 1)),
  );
  function msg(text, bad = false) {
    clearTimeout(timer.current);
    setToast({ text, bad, id: Date.now() });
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
    setFav(false);
    setCat(g);
    setQ("");
    setPermission("all");
    go(1);
  }
  async function refresh(quiet = false) {
    const id = ++seq.current;
    if (!quiet) setBusy(true);
    const [r, u] = await Promise.allSettled([
      api("/api/data" + (panel ? "?admin=1" : "")),
      api("/api/me"),
    ]);
    if (id !== seq.current) return;
    let issue = "";
    if (r.status === "fulfilled" && Array.isArray(r.value.rows)) {
      setRows(r.value.rows);
      setExtra(r.value);
    } else
      issue = "Catálogo indisponível. Confira a conexão e tente atualizar.";
    const account = u.value?.user || null;
    if (u.status === "rejected")
      issue = "Falha ao consultar a sessão. Tente atualizar.";
    setUser(account);
    if (!account) {
      showMe(false);
      setFav(false);
    }
    if (panel && ["Moderador", "Streamer"].includes(account?.role)) {
      try {
        const data = await api("/api/history");
        if (id === seq.current) setAudit(data);
      } catch {
        if (id === seq.current) setAudit(null);
        issue = "Histórico indisponível. Confira as migrações do D1.";
      }
    } else {
      setAudit(null);
      setEditor(null);
      if (panel)
        setView((v) =>
          [0, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].includes(v) ? 1 : v,
        );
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
      if (auto && !(view === 3 && audit?.items?.length > 50)) update();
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
  }, [editor, auto, moreBusy, view, audit?.items?.length]);
  useEffect(() => {
    if (!user?.id) return;
    function ping() {
      if (!document.hidden) api("/api/presence", "POST", {}).catch(() => {});
    }
    const timer = setInterval(ping, 55000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [user?.id]);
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
    const uid = list.find((c) => c.name === name)?.uid;
    if (uid)
      api("/api/count", "POST", { uid })
        .then(() =>
          setRows((old) =>
            old?.map((x) =>
              x.uid === uid ? { ...x, copies: x.copies + 1 } : x,
            ),
          ),
        )
        .catch(() => {});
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
        id: editor.id,
        description: form.get("description"),
        example: form.get("example") || name,
        state: form.has("enabled") ? 1 : 0,
        chat: form.get("reply")?.trim()
          ? {
              reply: form.get("reply").trim(),
              access: form.get("access"),
              delay: Number(form.get("delay")),
              from: form.get("from"),
              until: form.get("until"),
              choices: form
                .get("choices")
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
              game: form.get("game").trim(),
              auto: form.has("auto"),
              aliases: form
                .get("aliases")
                .toLowerCase()
                .split(/[,\s]+/)
                .filter(Boolean)
                .map((x) => (x.startsWith("!") ? x : "!" + x)),
            }
          : null,
        previous: editor.name,
        previousCategory: editor.category,
      });
      setEditor(null);
      setQ("");
      select([]);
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
  const sections = admin
    ? [
        0,
        ...(can("central") ? [13, 8, 12, 14] : []),
        1,
        2,
        3,
        5,
        ...(can("moderate") ? [15] : []),
        ...(can("bot") ? [7] : []),
        ...(can("shop") ? [9] : []),
        ...(can("obs") ? [10] : []),
        ...(user.role === "Streamer" ? [16, 11, 6] : []),
        4,
      ]
    : [1, 2, 4];
  const profile = (
    <Profile {...{ user, panel, logout, openProfile: () => showMe(true) }} />
  );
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
  const add = edit5 && (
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
    <MotionConfig reducedMotion={reduce || theme.stop ? "always" : "user"}>
      <div
        style={{
          "--accent": theme.color || "#ec1631",
          "--glow": Number(theme.glow ?? 50) / 100,
        }}
        className={[
          panel ? "panel" : "public",
          small ? "small" : "",
          compact || theme.dense ? "compact" : "",
          reduce || theme.stop ? "reduce" : "",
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
              <Brand theme={theme} />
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
                {admin && (
                  <Tools
                    key={user.id}
                    {...{ pages, sections, user, list, can, go }}
                    pick={(name) => {
                      filter("");
                      setQ(name);
                    }}
                  />
                )}
                <Connect error={problem} channel={channel} />
                <button
                  title="Alternar modo compacto"
                  aria-label="Alternar modo compacto"
                  aria-pressed={compact}
                  onClick={() => pref("compact", !compact, setCompact)}
                >
                  <Shrink />
                </button>
                {user && (
                  <span className={"desktop role " + user.role}>
                    <ShieldCheck />
                    {user.badge || user.role}
                  </span>
                )}
                {profile}
              </div>
            </header>
          </>
        ) : (
          <header>
            <div className="line wrap">
              <Brand theme={theme} />
              <Connect error={problem} channel={channel} />
              <nav>
                <a href="/#comandos">Comandos</a>
                <a href="/#comunidade">Comunidade</a>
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
          {!panel && !tab5 && (
            <Hero
              channel={channel}
              theme={theme}
              reduce={reduce || theme.stop}
            />
          )}
          {!panel && <Explore tab={tab5} />}
          {tab5 && <Five key={tab5} tab={tab5} user={user} msg={msg} />}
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
                      "Escolha uma categoria antes de aprovar uma sugestão.",
                      "Personalize a página de toda a comunidade.",
                      "Respostas automáticas no chat do Ivachuk.",
                      "Transmissão, automações e atividade da comunidade.",
                      "Gerencie itens e pedidos dos espectadores.",
                      "Contadores, sorteios e alertas para sua transmissão.",
                      "Acessos de cada moderador.",
                      "Estatísticas separadas por live.",
                      "Seu monitor de transmissão • organize os blocos e abra em tela cheia.",
                      "Audiência e atividade • Horário de Cuiabá",
                      "Ações no chat e histórico da equipe.",
                      "Conexões, automações, metas e sessões.",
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
          <motion.div
            key={view}
            initial={reduce || theme.stop ? false : { opacity: 0, y: 7 }}
            transition={{ duration: reduce || theme.stop ? 0 : 0.24 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {view === 0 &&
              (admin ? (
                <>
                  <Cards uid={user.id} items={stats} />
                  <Numbers audit={audit} rows={list} />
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
            {view === 1 && !panel && !tab5 && (
              <a className="communityLink" href="/#comunidade">
                <Lightbulb /> Sugestões e novidades <ArrowRight />
              </a>
            )}
            {view === 1 && !tab5 && (
              <section id="comandos">
                {!panel && (
                  <div className="line title">
                    <h2>
                      Catálogo <em>{rows?.length ?? "…"}</em>
                    </h2>
                    {refreshBtn}
                  </div>
                )}
                {edit5 && (
                  <Manage
                    {...{ send, selected, select, results, rows: list, msg }}
                  />
                )}
                <div className="tools">
                  <label className="search">
                    <Search />
                    <input
                      aria-label="Buscar comando"
                      type="search"
                      placeholder="Buscar comando…   Ctrl K"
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
                    {edit5 && <option value="off">Desativados</option>}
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
                  {user && (
                    <button aria-pressed={fav} onClick={() => setFav(!fav)}>
                      <Star />
                      Favoritos
                    </button>
                  )}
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
                {fav || cat || q || permission !== "all" ? (
                  <div className="line count">
                    {results.length} de {list.length} comandos
                    <button onClick={() => filter("")}>
                      Limpar filtros <X />
                    </button>
                  </div>
                ) : null}
                {busy && !rows ? (
                  <div
                    className="catalog grid skeleton"
                    aria-label="Carregando"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <div className="row" key={n} />
                    ))}
                  </div>
                ) : results.length ? (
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
                        key={c.uid}
                        role={mode === "list" ? "row" : "listitem"}
                        className={"row " + (c.state ? "" : "mutedRow")}
                      >
                        <code role={mode === "list" ? "cell" : undefined}>
                          {edit5 && (
                            <input
                              aria-label={"Selecionar " + c.name}
                              type="checkbox"
                              checked={selected.includes(c.id)}
                              onChange={(e) =>
                                select(
                                  e.target.checked
                                    ? [...selected, c.id].slice(0, 75)
                                    : selected.filter((i) => i !== c.id),
                                )
                              }
                            />
                          )}{" "}
                          {c.name}
                          {c.born > 0 && Date.now() - c.born < 604800000 && (
                            <sup>Novo</sup>
                          )}
                        </code>
                        <div role={mode === "list" ? "cell" : undefined}>
                          <Category
                            name={c.category}
                            {...{ cats, icons, colors }}
                          />
                        </div>
                        <small role={mode === "list" ? "cell" : undefined}>
                          <UsersIcon />
                          {c.state ? "Todos" : "Inativo"}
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
                          {user ? (
                            <button
                              aria-label={"Favoritar " + c.name}
                              aria-pressed={stars.includes(c.uid)}
                              onClick={() =>
                                send(
                                  "star",
                                  { uid: c.uid, on: !stars.includes(c.uid) },
                                  stars.includes(c.uid)
                                    ? "Favorito removido."
                                    : "Adicionado aos favoritos.",
                                )
                              }
                            >
                              <Star
                                fill={
                                  stars.includes(c.uid)
                                    ? "currentColor"
                                    : "none"
                                }
                              />
                            </button>
                          ) : (
                            <a
                              title="Entre para favoritar"
                              href="/auth/login"
                              aria-label="Entre para favoritar"
                            >
                              <Star />
                            </a>
                          )}
                          {edit5 && (
                            <>
                              <button
                                title={c.state ? "Desativar" : "Ativar"}
                                aria-label={
                                  (c.state ? "Desativar " : "Ativar ") + c.name
                                }
                                onClick={() =>
                                  send(
                                    "commands",
                                    {
                                      id: c.id,
                                      name: c.name,
                                      state: c.state ? 0 : 1,
                                      category: c.category,
                                    },
                                    c.state
                                      ? "Comando desativado."
                                      : "Comando ativado.",
                                    "PATCH",
                                  )
                                }
                              >
                                <Power />
                              </button>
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
                        <div className="detail">
                          <p>
                            {c.description || "Comando do chat de Ivachuk."}
                          </p>
                          <span>
                            Ex. <kbd>{c.example || c.name}</kbd>
                          </span>
                          <span>
                            {c.copies} {c.copies === 1 ? "cópia" : "cópias"}
                          </span>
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
                <h2>Histórico de comandos</h2>
                {edit5 && <Changes items={[...audit.items, ...list]} />}
                <p>A seta reverte a alteração mais recente do comando.</p>
                <Activity items={audit.items} undo={edit5 ? undo : null} />
                {audit.more && (
                  <button disabled={moreBusy} className="ghost" onClick={more}>
                    Carregar mais
                  </button>
                )}
              </section>
            )}
            {edit5 && view === 2 && <TagEditor {...{ tags, send }} />}
            {edit5 && view === 3 && audit?.trash?.length > 0 && (
              <section className="box trash">
                <h2>Lixeira</h2>
                {audit.trash.map((c) => (
                  <div className="line" key={c.id}>
                    <b>{c.name}</b>
                    <button
                      onClick={() =>
                        send(
                          "commands",
                          { undo: c.id },
                          "Comando restaurado.",
                          "PATCH",
                        )
                      }
                    >
                      <Undo2 />
                      Restaurar
                    </button>
                  </div>
                ))}
              </section>
            )}
            {((!panel && !tab5) || (view === 5 && admin)) && (
              <Community
                {...{ theme, ideas, send, user, admin: edit5, cats, channel }}
              />
            )}
            {view === 8 && can("central") && (
              <Central {...{ user, channel, msg, go, refresh }} />
            )}
            {view === 7 && can("bot") && (
              <BotPanel rows={list} {...{ user, send, msg, edit: setEditor }} />
            )}
            {view === 6 && user?.role === "Streamer" && (
              <Appearance theme={theme} send={send} />
            )}
            {view >= 13 && sections.includes(view) && (
              <Six
                key={view + ":" + user.id}
                {...{ view, user, channel, msg, can }}
              />
            )}
            {view >= 9 && view <= 12 && sections.includes(view) && (
              <Five
                key={view}
                tab={["manage", "obs", "team", "history"][view - 9]}
                user={user}
                msg={msg}
              />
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
            <span>Ivachuk TV · 7.0</span>
            <a href={panel ? "/" : "/dashboard"}>
              {panel ? "Catálogo público" : "Painel de moderação"}{" "}
              <ArrowRight />
            </a>
          </footer>
        </main>
        {personal && user && (
          <Personal user={user} close={() => showMe(false)} />
        )}
        {top && (
          <button
            className="toTop primary"
            title="Voltar ao topo"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: reduce || theme.stop ? "instant" : "smooth",
              })
            }
          >
            <ArrowUp />
          </button>
        )}
        {editor && edit5 && (
          <Modal
            {...{ editor, close: () => setEditor(null), save, saving, cats }}
          />
        )}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              key={toast.id}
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
