"use client";
import { useEffect, useState, useRef } from "react";
import {
  Star,
  ArrowUp,
  History,
  Upload,
  Download,
  ShieldCheck,
  Check,
  X,
  Lightbulb,
  Undo2,
  ThumbsUp,
  Radio,
  Clock,
  ArrowUpRight,
  Pencil,
  Trash2,
  Heart,
  Film,
  Flame,
  Hash,
  Headphones,
  Trophy,
  Gamepad2,
  Eye,
  Play,
} from "lucide-react";
import Five from "./five";
import { Avatar, api, twitch } from "./common";
import { motion } from "framer-motion";
const verbs = { POST: "Adicionou", PATCH: "Editou", DELETE: "Removeu" };
export const moreIcons = [Heart, Film, Flame, Hash, Headphones, Trophy];
const names = [
  "Chat",
  "Dados",
  "Info",
  "Pessoas",
  "PC",
  "Música",
  "Coração",
  "Filme",
  "Fogo",
  "Hash",
  "Áudio",
  "Troféu",
];
export function link(url) {
  try {
    const x = new URL(url);
    return x.protocol === "https:" ? x.href : undefined;
  } catch {
    return undefined;
  }
}
export function Sheet({ close, title, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheetBody">
        <div className="line">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Fechar">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Personal({ user, close }) {
  const [d, set] = useState();
  useEffect(() => {
    api("/api/profile")
      .then(set)
      .catch(() => set(false));
  }, []);
  return (
    <Sheet title="Meu perfil" close={close}>
      <div className="idcover">
        {link(user.banner) && <img src={user.banner} alt="" />}
        <Avatar user={user} />
        <div>
          <b>{user.display}</b>
          <div>
            @{user.login} · {user.badge || user.role}
          </div>
        </div>
      </div>
      <p>
        Primeiro acesso em{" "}
        {new Date(user.since).toLocaleDateString("pt-BR", {
          timeZone: "America/Cuiaba",
        })}
      </p>
      <Five tab="profile" user={user} />
      {user.rights?.includes("access") && <AccessList />}
      {d ? (
        <>
          <div className="personal">
            {Object.keys(verbs).map((k) => (
              <div key={k}>
                {verbs[k]}
                <strong>{d.counts.find((x) => x.action === k)?.n || 0}</strong>
              </div>
            ))}
          </div>
          <h3>Minhas últimas alterações</h3>
          {!d.items.length && <p>Nenhuma atividade registrada.</p>}
          {d.items.map((x) => (
            <div className="line" key={x.id}>
              <span>
                {verbs[x.action]} {x.name}
              </span>
              <time>
                {new Date(x.at_ms).toLocaleString("pt-BR", {
                  timeZone: "America/Cuiaba",
                })}
              </time>
            </div>
          ))}
        </>
      ) : (
        <p>{d === false ? "Perfil indisponível" : "Carregando…"}</p>
      )}
    </Sheet>
  );
}
export function Numbers({ audit, rows }) {
  if (!audit) return null;
  const days = Array.from({ length: 14 }, (_, i) => audit.day - 13 + i);
  const n = days.map((k) => audit.traffic.find((a) => a.day === k)?.n || 0);
  const total = (arr) => arr.reduce((a, b) => a + b, 0),
    current = total(n.slice(7)),
    previous = total(n.slice(0, 7));
  const top = rows
    .filter((x) => x.copies)
    .sort((a, b) => b.copies - a.copies)
    .slice(0, 5);
  return (
    <div className="analytics">
      <section className="box">
        <div className="line">
          <h2>Visitas · 7 dias</h2>
          <b>{current}</b>
        </div>
        <p>
          {previous
            ? ((current / previous - 1) * 100).toFixed(1).replace(".", ",") +
              "% · "
            : ""}
          {previous} nos 7 dias anteriores
        </p>
        <div className="chart">
          {days.slice(7).map((d, i) => (
            <div key={d}>
              <b>{n[i + 7]}</b>
              <div>
                <span
                  style={{
                    height:
                      Math.max(
                        2,
                        (n[i + 7] * 100) / Math.max(1, ...n.slice(7)),
                      ) + "%",
                  }}
                />
              </div>
              <time>
                {new Date(d * 86400000).toLocaleDateString("pt-BR", {
                  day: "2-digit",
                  month: "2-digit",
                  timeZone: "UTC",
                })}
              </time>
            </div>
          ))}
        </div>
      </section>
      {[
        [top, "Mais copiados"],
        [audit.mods.slice(0, 5), "Ações da equipe"],
      ].map(([arr, l]) => (
        <section className="box rank" key={l}>
          <h2>{l}</h2>
          {arr.map((a, i) => (
            <div className="line" key={i}>
              <i>0{i + 1}</i>
              <span>{a.actor || a.name}</span>
              <b>{a.n || a.copies}</b>
            </div>
          ))}
          {!arr.length && <p>Sem registros até agora.</p>}
        </section>
      ))}
    </div>
  );
}
export function TimeLive({ channel }) {
  const [now, set] = useState(0);
  useEffect(() => {
    set(Date.now());
    const t = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const secs = Math.max(
    0,
    Math.floor((now - Date.parse(channel.started)) / 1000),
  );
  if (!now || !isFinite(secs)) return null;
  return (
    <span>
      <Clock />
      {[Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60]
        .map((v) => String(v).padStart(2, "0"))
        .join(":")}
    </span>
  );
}
export function Community({ theme, ideas, send, user, admin, cats, channel }) {
  const [category, setCategory] = useState("");
  async function submit(e) {
    e.preventDefault();
    let form = e.currentTarget,
      fields = Object.fromEntries(new FormData(form));
    fields.name = "!" + fields.name.trim().toLowerCase().replace(/^!/, "");
    if (await send("ideas", fields, "Sugestão enviada.")) form.reset();
  }
  return (
    <section id="comunidade">
      {!admin && (
        <>
          <div className="line title">
            <h2>Comunidade</h2>
            <div className="net">
              {["instagram", "youtube", "discord"].map((k) =>
                link(theme[k]) ? (
                  <a
                    key={k}
                    href={link(theme[k])}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {k} <ArrowUpRight />
                  </a>
                ) : null,
              )}
            </div>
          </div>
          {theme.news && (
            <div className="box news">
              <h3>Novidades do canal</h3>
              <p>{theme.news}</p>
            </div>
          )}
          {channel?.clips?.length > 0 && (
            <section className="box clips">
              <div className="line">
                <h2>Clipes recentes</h2>
                <a href={twitch + "/clips"} target="_blank" rel="noreferrer">
                  Ver todos <ArrowUpRight />
                </a>
              </div>
              <div>
                {channel.clips.map((c) => (
                  <a
                    href={link(c.url)}
                    key={c.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img loading="lazy" alt="" src={link(c.image)} />
                    <span>
                      <Play />
                      {c.title}
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      <div className="box">
        <div className="line">
          <h2>
            Sugestões <em>{ideas.length}</em>
          </h2>
          {admin && (
            <select
              aria-label="Categoria para aprovação"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {cats.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          )}
        </div>
        {user ? (
          <form className="suggest" onSubmit={submit}>
            <input
              required
              aria-label="Comando sugerido"
              name="name"
              pattern="!?[a-zA-ZÀ-ÿ0-9_]{1,32}"
              placeholder="!comando"
            />
            <input
              required
              name="detail"
              maxLength={180}
              aria-label="Descrição da sugestão"
              placeholder="O que ele faria?"
            />
            <button className="primary">
              <Lightbulb />
              Sugerir
            </button>
          </form>
        ) : (
          <a href="/auth/login" className="ghost">
            Entre para sugerir e votar
          </a>
        )}
        {!ideas.length && <p>Nenhuma sugestão pendente.</p>}
        {ideas.map((x) => (
          <div className="idea" key={x.id}>
            <button
              className="ghost"
              aria-label={"Votar em " + x.name}
              disabled={!user}
              aria-pressed={!!x.voted}
              onClick={() =>
                send(
                  "vote",
                  { id: x.id, on: !x.voted },
                  x.voted ? "Voto removido." : "Voto registrado.",
                )
              }
            >
              <ThumbsUp />
              {x.score}
            </button>
            <div>
              <strong>{x.name}</strong>
              <p>{x.detail}</p>
            </div>
            {admin && (
              <>
                <button
                  className="ghost"
                  onClick={() => {
                    const g = cats.includes(category) ? category : cats[0];
                    if (confirm("Publicar " + x.name + " em " + g + "?"))
                      send(
                        "commands",
                        {
                          name: x.name,
                          description: x.detail,
                          category: g,
                          idea: x.id,
                        },
                        "Sugestão publicada.",
                      );
                  }}
                >
                  <Check />
                  Aprovar
                </button>
                <button
                  className="ghost"
                  onClick={() => {
                    if (confirm("Rejeitar " + x.name + "?"))
                      send("reject", { id: x.id }, "Sugestão rejeitada.");
                  }}
                >
                  <X />
                  Rejeitar
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
export function TagEditor({ tags, send }) {
  const [tag, set] = useState(null),
    [issue, warn] = useState(false);
  return (
    <section className="box tagAdmin">
      <div className="line">
        <h2>Editar categorias</h2>
        <button
          className="primary"
          onClick={() => {
            warn(false);
            set({});
          }}
        >
          Nova categoria
        </button>
      </div>
      <p>
        Para excluir uma categoria, mova seus comandos ativos e desativados para
        outra. Comandos sem categoria serão restaurados na primeira disponível.
      </p>
      {tags.map((t) => (
        <div className="line" key={t.id}>
          <b style={{ color: t.color }}>{t.label}</b>
          <button
            title={"Editar " + t.label}
            onClick={() => {
              warn(false);
              set(t);
            }}
          >
            <Pencil />
          </button>
          <button
            title={"Excluir " + t.label}
            onClick={() =>
              confirm("Excluir " + t.label + "?") &&
              send("tag", { id: t.id }, "Categoria excluída.", "DELETE")
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {tag && (
        <Sheet
          title={tag.id ? "Editar categoria" : "Nova categoria"}
          close={() => set(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await send(
                  "tag",
                  { ...f, id: tag.id, icon: Number(f.icon) },
                  "Categoria salva.",
                )
              )
                set(null);
              else warn(true);
            }}
          >
            {issue && (
              <p className="dialogIssue">
                Confira se o nome já existe e tente novamente.
              </p>
            )}
            <label>
              Nome
              <input
                name="label"
                required
                maxLength={32}
                defaultValue={tag.label}
              />
            </label>
            <label>
              Cor
              <input
                type="color"
                name="color"
                defaultValue={tag.color || "#ff344e"}
              />
            </label>
            <label>
              Ícone
              <select name="icon" defaultValue={tag.icon || 0}>
                {names.map((x, i) => (
                  <option value={i} key={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary">Salvar categoria</button>
          </form>
        </Sheet>
      )}
    </section>
  );
}
export function Appearance({ theme, send }) {
  const [t, set] = useState(theme);
  function field(key, label, type = "text", fallback = "") {
    return (
      <label key={key}>
        {label}
        <input
          type={type}
          maxLength={500}
          placeholder={type === "url" ? "https://" : ""}
          value={t[key] ?? fallback}
          onChange={(e) => set({ ...t, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <form
      className="box look"
      onSubmit={(e) => {
        e.preventDefault();
        send(
          "theme",
          {
            color: "#ed1835",
            logo: "",
            banner: "",
            instagram: "",
            youtube: "",
            discord: "",
            ...t,
          },
          "Personalização publicada.",
        );
      }}
    >
      <h2>Aparência do canal</h2>
      <p>
        Somente o streamer. As alterações valem para todos. Use links HTTPS
        diretos para imagens.
      </p>
      <div>
        <a className="ghost" href="/auth/login?followers=1">
          Autorizar contador de seguidores
        </a>
        <p>
          Opcional. Se o total público não estiver disponível, entre novamente
          com a conta do canal. O site guarda apenas a contagem.
        </p>
      </div>
      <div className="pair">
        {field("color", "Cor principal", "color", "#ed1835")}
        {field("glow", "Brilho • " + (t.glow ?? 50) + "%", "range", 50)}
        {field("logo", "Logotipo", "url")}
        {field("banner", "Banner", "url")}
        {field("offline", "Mensagem offline")}
        {field("news", "Novidades")}
        {field("instagram", "Instagram", "url")}
        {field("youtube", "YouTube", "url")}
        {field("discord", "Discord", "url")}
        <label>
          Fundo
          <select
            value={t.static ? "static" : "animated"}
            onChange={(e) => set({ ...t, static: e.target.value === "static" })}
          >
            <option value="animated">Animado</option>
            <option value="static">Estático</option>
          </select>
        </label>
      </div>
      <label>
        <input
          type="checkbox"
          checked={!t.stop}
          onChange={(e) => set({ ...t, stop: !e.target.checked })}
        />{" "}
        Animações da interface
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!t.dense}
          onChange={(e) => set({ ...t, dense: e.target.checked })}
        />{" "}
        Cards compactos para todos
      </label>
      <div className="line">
        <button className="primary">Publicar alterações</button>
        <button
          type="button"
          onClick={() => {
            warn(false);
            set({});
          }}
        >
          Restaurar padrão
        </button>
      </div>
    </form>
  );
}
export function Manage({ send, selected, select, results, rows, msg }) {
  const [importing, set] = useState(false);
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            rows.map(
              ({ name, category, description, example, state, chat }) => ({
                name,
                category,
                description,
                example,
                state,
                chat,
              }),
            ),
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "ivachuk-comandos.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  async function load(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || file.size > 2000000)
      return msg("Escolha um arquivo JSON de até 2 MB.", true);
    try {
      const data = JSON.parse(await file.text());
      if (
        !Array.isArray(data) ||
        !data.length ||
        data.length > 2000 ||
        data.some((x) => typeof x?.name !== "string" || !x.category)
      )
        throw Error();
      if (
        !confirm(
          "Importar " +
            data.length +
            " comandos? Nomes existentes serão ignorados. As categorias devem existir. As respostas importadas podem ser enviadas pelo bot.",
        )
      )
        return;
      set(true);
      let total = 0;
      for (let i = 0; i < data.length; i += 40) {
        const d = await api("/api/commands", "POST", {
          items: data
            .slice(i, i + 40)
            .map(({ name, category, description, example, state, chat }) => ({
              name,
              category,
              description,
              example,
              state,
              chat,
            })),
        });
        total += d.changed;
      }
      msg(total + " importados. " + (data.length - total) + " ignorados.");
      await send(null);
    } catch (e) {
      msg(
        e.status
          ? e.message + " Confira os lotes já importados."
          : "Confira o formato do JSON.",
        true,
      );
      await send(null);
    } finally {
      set(false);
    }
  }
  function bulk(state) {
    const items = rows
      .filter((x) => selected.includes(x.id))
      .map((x) => ({ id: x.id, name: x.name, category: x.category, state }));
    if (
      !items.length ||
      !confirm("Aplicar a ação a " + items.length + " comando(s)?")
    )
      return;
    send(
      "commands",
      { items },
      "Seleção atualizada.",
      state === -1 ? "DELETE" : "PATCH",
    );
  }
  return (
    <div className="manage">
      <button
        onClick={() =>
          select(selected.length ? [] : results.slice(0, 75).map((x) => x.id))
        }
      >
        {selected.length
          ? "Limpar (" + selected.length + ")"
          : "Selecionar até 75"}
      </button>
      {selected.length > 0 && (
        <>
          <button onClick={() => bulk(1)}>Ativar</button>
          <button onClick={() => bulk(0)}>Desativar</button>
          <button onClick={() => bulk(-1)}>Remover seleção</button>
        </>
      )}
      <button onClick={download}>
        <Download />
        Exportar JSON
      </button>
      <label>
        <Upload />
        {importing ? "Importando…" : "Importar JSON"}
        <input
          hidden
          type="file"
          disabled={importing}
          accept=".json"
          onChange={load}
        />
      </label>
    </div>
  );
}

function AccessList() {
  const [term, filter] = useState(""),
    [page, go] = useState(0),
    [data, set] = useState(null);
  useEffect(() => {
    let alive = true,
      seq = 0;
    async function refresh() {
      const id = ++seq;
      if (document.hidden) {
        set(null);
        return;
      }
      try {
        const d = await api(
          "/api/access?page=" + page + "&q=" + encodeURIComponent(term),
        );
        if (alive && id === seq) set(d);
      } catch {
        if (alive && id === seq) set(false);
      }
    }
    const first = setTimeout(refresh, 200),
      timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [page, term]);
  function turn(n) {
    set(null);
    go(n);
  }
  return (
    <details className="accessList">
      <summary>
        <ShieldCheck size={17} /> Acessos ao site
      </summary>
      <p>
        Somente moderação · Horário de Cuiabá
        <br />
        Conectado indica atividade no site nos últimos 2 minutos com sessão
        válida.
      </p>
      <input
        type="search"
        aria-label="Buscar conta Twitch"
        placeholder="Buscar conta Twitch"
        maxLength={32}
        value={term}
        onChange={(e) => {
          turn(0);
          filter(e.target.value);
        }}
      />
      {data?.items?.map((a) => (
        <div className="accessEntry" key={a.login}>
          <strong>@{a.login}</strong>
          <span className={a.online ? "activeNow" : ""}>
            {a.online ? "Conectado" : "Desconectado"}
          </span>
          <small>
            Último login ·{" "}
            {a.lastLogin ? (
              <time dateTime={new Date(a.lastLogin).toISOString()}>
                {new Date(a.lastLogin).toLocaleString("pt-BR", {
                  timeZone: "America/Cuiaba",
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </time>
            ) : (
              "Sem registro anterior"
            )}
          </small>
        </div>
      ))}
      {!data?.items?.length && (
        <p>
          {data === false
            ? "Não foi possível consultar os acessos."
            : data
              ? "Nenhuma conta encontrada."
              : "Carregando…"}
        </p>
      )}
      {(page > 0 || data?.more) && (
        <div className="line">
          <button disabled={!page} onClick={() => turn(page - 1)}>
            Anterior
          </button>
          {page + 1}
          <button disabled={!data?.more} onClick={() => turn(page + 1)}>
            Próxima
          </button>
        </div>
      )}
    </details>
  );
}
