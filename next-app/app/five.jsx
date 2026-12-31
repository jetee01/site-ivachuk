"use client";
import { useEffect, useState, useRef } from "react";
import {
  Trophy,
  CalendarDays,
  Clapperboard,
  ShoppingBag,
  Terminal,
  Download,
  ArrowUpRight,
  Monitor,
  Gift,
  ChevronUp,
  ChevronDown,
  Copy,
  RefreshCw,
} from "lucide-react";
import { Markers } from "./six";
import { api } from "./common";
const rights = {
  commands: "Comandos e categorias",
  bot: "Controle do bot",
  central: "Central e transmissões",
  access: "Acessos ao site",
  shop: "Loja e entregas",
  obs: "Overlays e alertas",
  moderate: "Moderação do chat e Modo Escudo",
};
const names = {
  ranking: "Ranking",
  clips: "Clipes",
  agenda: "Agenda",
  store: "Loja",
  history: "Transmissões",
  obs: "Overlays OBS",
  team: "Equipe",
  manage: "Recompensas",
};
const date = (t) =>
  new Date(t).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Cuiaba",
  });
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f!]/g, "")
    .trim();
export function match(c, q) {
  const needle = norm(q);
  return [c.name, ...(c.aliases || [])].some((x) => {
    const a = norm(x);
    if (a.includes(needle)) return true;
    if (needle.length < 4 || Math.abs(a.length - needle.length) > 2)
      return false;
    let row = Array.from({ length: a.length + 1 }, (_, i) => i);
    for (const ch of needle) {
      let next = [row[0] + 1];
      for (let i = 1; i <= a.length; i++)
        next.push(
          Math.min(
            row[i] + 1,
            next[i - 1] + 1,
            row[i - 1] + (ch === a[i - 1] ? 0 : 1),
          ),
        );
      row = next;
    }
    return row[a.length] <= (needle.length >= 6 ? 2 : 1);
  });
}
export function Connect({ error, channel }) {
  const [online, set] = useState(true);
  useEffect(() => {
    const f = () => set(navigator.onLine);
    f();
    window.addEventListener("offline", f);
    window.addEventListener("online", f);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("online", f);
      window.removeEventListener("offline", f);
    };
  }, []);
  const status = !online
    ? "Sem internet"
    : error
      ? "Falha de conexão"
      : channel
        ? "Conectado"
        : "Aguardando Twitch";
  return (
    <span
      className={"connection5 " + (status === "Conectado" ? "ok" : "")}
      title={status}
      aria-label={status}
      role="status"
    >
      <i />
      <span>{status}</span>
    </span>
  );
}
export function Explore({ tab }) {
  const [install, set] = useState();
  useEffect(() => {
    const capture = (e) => {
      e.preventDefault();
      set(e);
    };
    window.addEventListener("beforeinstallprompt", capture);
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, []);
  return (
    <div className="explore5">
      {[
        ["", Terminal],
        ["ranking", Trophy],
        ["clips", Clapperboard],
        ["agenda", CalendarDays],
        ["store", ShoppingBag],
      ].map(([k, I]) => (
        <a
          key={k}
          aria-current={tab === k ? "page" : undefined}
          href={k ? "/?secao=" + k : "/#comandos"}
        >
          <I />
          {names[k] || "Comandos"}
        </a>
      ))}
      {install && (
        <button
          onClick={async () => {
            await install.prompt();
            set(null);
          }}
        >
          <Download />
          Instalar
        </button>
      )}
    </div>
  );
}
export function Cards({ items, uid }) {
  const [order, O] = useState([0, 1, 2, 3]);
  const key = "cards5-" + uid;
  useEffect(() => {
    try {
      const x = JSON.parse(localStorage.getItem(key));
      if (x?.slice().sort().join() === "0,1,2,3") O(x);
    } catch {}
  }, [uid]);
  function move(i, j) {
    const a = [...order];
    [a[i], a[j]] = [a[j], a[i]];
    O(a);
    try {
      localStorage.setItem(key, JSON.stringify(a));
    } catch {}
  }
  return (
    <div className="stats">
      {order.map((k, i) => {
        const [l, n, I] = items[k];
        return (
          <section
            key={k}
            style={{ position: "relative" }}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const j = e.dataTransfer.getData("text/plain");
              if (/^[0-3]$/.test(j)) move(+j, i);
            }}
          >
            <span>
              <I />
            </span>
            <p>{l}</p>
            <b>{n ?? "—"}</b>
            <div className="sort5">
              <button
                disabled={!i}
                aria-label={"Antecipar " + l}
                onClick={() => move(i, i - 1)}
              >
                <ChevronUp />
              </button>
              <button
                disabled={i === 3}
                aria-label={"Mover para depois " + l}
                onClick={() => move(i, i + 1)}
              >
                <ChevronDown />
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
export default function Five({ tab, user, msg }) {
  const [d, D] = useState(null),
    [busy, B] = useState(false),
    [days, P] = useState(7),
    [sort, S] = useState("views"),
    [start, L] = useState(""),
    [edit, E] = useState(null),
    [tip, A] = useState("");
  const seq = useRef(0);
  const note = (s, bad = false) => {
    A(s);
    msg?.(s, bad);
  };
  const media = ["clips", "agenda"].includes(tab);
  async function load() {
    const n = ++seq.current;
    try {
      const x = await api(
        media
          ? "/api/" + tab + "?days=" + days
          : "/api/five?tab=" + tab + "&start=" + encodeURIComponent(start),
      );
      if (n === seq.current) D(x);
    } catch (e) {
      if (n === seq.current) {
        D(false);
        A(e.message);
      }
    }
  }
  useEffect(() => {
    D(null);
    A("");
    load();
    return () => {
      seq.current++;
    };
  }, [tab, days, start, user?.id]);
  async function act(action, fields = {}) {
    B(true);
    try {
      await api("/api/five", "POST", { ...fields, action });
      await load();
      note(
        action === "redeem"
          ? "Pedido registrado. Aguarde a entrega da equipe."
          : "Alterações salvas.",
      );
      return true;
    } catch (e) {
      note(e.message, true);
      return false;
    } finally {
      B(false);
    }
  }
  const submit = (fn) => async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (await fn(Object.fromEntries(data), data)) form.reset();
  };
  if (!d)
    return (
      <div className="box">
        {d === false ? (
          <>
            <p>{tip || "Serviço indisponível"}</p>
            <button onClick={load}>Tentar novamente</button>
          </>
        ) : (
          "Carregando…"
        )}
      </div>
    );
  const obs = (label, opts) => {
    const u =
      location.origin +
      "/obs.html#" +
      new URLSearchParams({ key: d.key, ...opts });
    return (
      <div className="row5" key={label}>
        <b>{label}</b>
        <button
          className="ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(u);
              note("Link copiado.");
            } catch {
              prompt("Copie o link privado", u);
            }
          }}
        >
          <Copy />
          Copiar URL
        </button>
        <a target="_blank" rel="noreferrer" href={u}>
          Prévia ↗
        </a>
      </div>
    );
  };
  return (
    <div className="five">
      {tab !== "profile" && (
        <div className="top5">
          {["ranking", "agenda", "clips", "store"].includes(tab) && (
            <h2>{names[tab]}</h2>
          )}
          <button className="ghost" onClick={load} aria-label="Atualizar seção">
            <RefreshCw />
          </button>
        </div>
      )}
      {tip && <p role="status">{tip}</p>}
      {tab === "ranking" && (
        <section className="box">
          <p>
            Top 100 · Um ponto por minuto com comando aceito durante a live.
            Resgates não afetam a classificação. Você pode ocultar sua conta em
            Meu perfil.
          </p>
          {d.map((x, i) => (
            <div key={i} className="row5">
              <strong style={{ color: i < 3 ? "#ff5262" : "#bbb" }}>
                #{i + 1}
              </strong>
              <div
                style={{ borderLeft: "3px solid " + x.color, paddingLeft: 12 }}
              >
                <b>@{x.login}</b>
                {x.bio && <p>{x.bio}</p>}
              </div>
              <strong>{num(x.earned)} pts</strong>
            </div>
          ))}
          {!d.length && (
            <p>O ranking começa com a próxima participação ao vivo.</p>
          )}
        </section>
      )}
      {tab === "clips" && (
        <>
          <div className="filters5">
            <select
              aria-label="Período"
              value={days}
              onChange={(e) => P(+e.target.value)}
            >
              {[1, 7, 30].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "Últimas 24 horas" : "Últimos " + n + " dias"}
                </option>
              ))}
            </select>
            <select
              aria-label="Ordem dos clipes"
              value={sort}
              onChange={(e) => S(e.target.value)}
            >
              <option value="views">Mais vistos</option>
              <option value="date">Mais recentes</option>
            </select>
          </div>
          <div className="tiles5">
            {[...d]
              .sort((a, b) =>
                sort === "views"
                  ? b.views - a.views
                  : Date.parse(b.start) - Date.parse(a.start),
              )
              .map((x) => (
                <a
                  className="box"
                  href={x.url}
                  key={x.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img loading="lazy" src={x.image} alt="" />
                  <b>{x.title} ↗</b>
                  <p>
                    {num(x.views)} visualizações · {date(x.start)}
                  </p>
                </a>
              ))}
          </div>
          {!d.length && <p>Nenhum clipe neste período.</p>}
        </>
      )}
      {tab === "agenda" && (
        <section className="box">
          <p>Próximas transmissões · Horário de Cuiabá</p>
          {d.map((x) => (
            <div key={x.start} className="row5">
              <strong>{date(x.start)}</strong>
              <b>{x.title || "Live do Ivachuk"}</b>
              {x.game}
            </div>
          ))}
          {!d.length && <p>Sem transmissões agendadas na Twitch.</p>}
          <a
            href="https://www.twitch.tv/ivachuk/schedule"
            target="_blank"
            rel="noreferrer"
          >
            Abrir agenda na Twitch ↗
          </a>
        </section>
      )}
      {tab === "profile" && (
        <details>
          <summary>Personalizar perfil · {num(d.self?.balance)} pontos</summary>
          <form
            onSubmit={submit(async (x) => {
              await act("profile", { ...x, visible: !!x.visible });
              return false;
            })}
          >
            <label>
              Biografia no ranking
              <input
                name="bio"
                maxLength={140}
                defaultValue={d.self?.bio || ""}
              />
            </label>
            <label>
              Cor de destaque
              <input
                type="color"
                name="color"
                defaultValue={d.self?.color || "#df142e"}
              />
            </label>
            <label>
              <input
                type="checkbox"
                name="visible"
                defaultChecked={d.self?.visible !== 0}
              />{" "}
              Mostrar meu nome e bio no ranking
            </label>
            <button className="primary" disabled={busy}>
              Salvar perfil
            </button>
          </form>
          <p>
            {num(d.self?.earned)} pontos ganhos · {d.favorites.length} favoritos
          </p>
          <p>{d.favorites.map((x) => x.name).join(" · ")}</p>
          <a href="/?secao=store">Ir para a loja ↗</a>
        </details>
      )}
      {["manage", "store"].includes(tab) && (
        <>
          {tab === "manage" ? (
            <form
              className="box"
              onSubmit={submit((x) =>
                act("reward", { title: x.title, cost: Number(x.cost) }),
              )}
            >
              <h2>Criar recompensa</h2>
              <label>
                Benefício
                <input
                  name="title"
                  required
                  maxLength={85}
                  placeholder="Escolher um desafio na live"
                />
              </label>
              <label>
                Preço em pontos
                <input
                  name="cost"
                  type="number"
                  min="1"
                  max="1000000"
                  defaultValue="10"
                  required
                />
              </label>
              <button className="primary" disabled={busy}>
                Adicionar recompensa
              </button>
            </form>
          ) : (
            <section className="box balance5">
              {user ? (
                <h2>{num(d.self?.balance)} pontos disponíveis</h2>
              ) : (
                <a className="primary" href="/auth/login">
                  Entrar com a Twitch
                </a>
              )}
              <p>
                Ganhe um ponto por minuto em que usar um comando aceito na live.
                Os benefícios são entregues pela equipe. Estes pontos são do
                site.
              </p>
            </section>
          )}
          <div className="tiles5">
            {d.items.map((x) => (
              <section className="box" key={x.id}>
                <Gift />
                <h3>{x.title}</h3>
                <p>{num(x.cost)} pontos</p>
                {tab === "manage" ? (
                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => act("switch", { id: x.id })}
                  >
                    {x.active ? "Pausar" : "Publicar"}
                  </button>
                ) : (
                  <button
                    className="primary"
                    disabled={busy || !user || (d.self?.balance || 0) < x.cost}
                    onClick={() =>
                      confirm(
                        "Resgatar " + x.title + " por " + x.cost + " pontos?",
                      ) &&
                      act("redeem", {
                        id: x.id,
                        cost: x.cost,
                        request: crypto.randomUUID(),
                      })
                    }
                  >
                    Resgatar
                  </button>
                )}
              </section>
            ))}
          </div>
          {!d.items.length && <p>Nenhuma recompensa publicada ainda.</p>}
          {user && (
            <section className="box">
              <h2>
                {tab === "manage" ? "Pedidos da comunidade" : "Meus resgates"}
              </h2>
              {!d.orders.length && <p>Nenhum pedido.</p>}
              {d.orders.map((o) => (
                <div className="row5" key={o.id}>
                  <div>
                    <b>
                      #{o.id} · {o.title}
                    </b>
                    <p>
                      @{o.login} · {date(o.stamp)} · {o.cost} pts
                    </p>
                  </div>
                  <b>{o.status}</b>
                  {tab === "manage" &&
                    o.status === "Pendente" &&
                    ["Entregue", "Cancelado"].map((status) => (
                      <button
                        disabled={busy}
                        key={status}
                        className="ghost"
                        onClick={() =>
                          confirm(
                            status === "Entregue"
                              ? "Confirmar entrega?"
                              : "Cancelar e devolver os pontos?",
                          ) && act("settle", { id: o.id, status })
                        }
                      >
                        {status === "Entregue" ? "Entregar" : "Devolver pontos"}
                      </button>
                    ))}
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {tab === "obs" && (
        <>
          <section className="box">
            <h2>Fontes de navegador</h2>
            <p>
              No OBS, crie uma fonte Navegador de 900 × 180 e cole a URL.
              Mantenha os links privados. Alertas e sorteios aparecem por 12
              segundos.
            </p>
            {obs("Vencedor do sorteio", { winner: 1 })}
            {obs("Alerta personalizado", {})}
            {d.counters.map((x) => obs(x.name, { counter: x.uid }))}
            {user.role === "Streamer" && (
              <button
                disabled={busy}
                className="ghost"
                onClick={() =>
                  confirm("Invalidar todas as URLs anteriores?") &&
                  act("rotate")
                }
              >
                Renovar links privados
              </button>
            )}
          </section>
          <form
            className="box"
            onSubmit={submit(
              (x) => confirm("Exibir esta mensagem no OBS?") && act("alert", x),
            )}
          >
            <label>
              Alerta na transmissão
              <input
                name="title"
                required
                maxLength={85}
                placeholder="Meta alcançada!"
              />
            </label>
            <button disabled={busy} className="primary">
              Exibir alerta
            </button>
          </form>
        </>
      )}
      {tab === "history" && (
        <section className="box">
          <h2>Lives registradas</h2>
          <p>
            Horário de Cuiabá · Selecione uma transmissão para conferir os
            comandos aceitos e os valores finais dos contadores.
          </p>
          {!d.lives.length && (
            <p>
              Nenhuma transmissão registrada. Confira o Cron em Central da Live
              → Sistema.
            </p>
          )}
          {d.lives.map((x) => (
            <article key={x.start}>
              <button
                className="row5"
                style={{ width: "100%", textAlign: "left" }}
                aria-expanded={start === x.start}
                onClick={() => L(start === x.start ? "" : x.start)}
              >
                <div>
                  <b>{x.title}</b>
                  <p>
                    {date(x.start)} · {x.game} ·{" "}
                    {x.ended
                      ? Math.max(
                          0,
                          Math.round((x.ended - Date.parse(x.start)) / 60000),
                        ) + " min"
                      : Date.now() - x.seen < 180000
                        ? "Ao vivo"
                        : "Sem sinal"}
                  </p>
                </div>
                <strong>Pico · {x.peak}</strong>
              </button>
              {start === x.start && (
                <div className="balance5">
                  <Markers key={x.start} start={x.start} user={user} />
                  <p>
                    {d.stats.reduce((a, v) => a + v.hits, 0)} comandos aceitos
                  </p>
                  {d.stats.map((r) => (
                    <div key={r.command} className="row5">
                      <b>{r.command}</b>
                      {r.hits} usos · contador {r.n}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
      {tab === "team" && (
        <>
          <form
            className="box"
            key={edit?.uid || "new"}
            onSubmit={submit(async (x, data) => {
              const ok = await act("team", {
                login: x.login.trim().toLowerCase().replace(/^@/, ""),
                title: x.title,
                rights: data.getAll("rights"),
              });
              if (ok) E(null);
              return ok;
            })}
          >
            <h2>Permissões individuais</h2>
            <p>
              A Twitch precisa reconhecer a conta como moderadora. Sem
              personalização, os quatro primeiros acessos ficam liberados. Loja
              e OBS exigem permissão explícita.
            </p>
            <label>
              Login Twitch
              <input
                required
                name="login"
                defaultValue={edit?.login}
                readOnly={!!edit}
                maxLength={26}
              />
            </label>
            <label>
              Nome do cargo
              <input
                name="title"
                required
                maxLength={28}
                defaultValue={edit?.title || "Moderador"}
              />
            </label>
            {Object.entries(rights).map(([k, v], i) => (
              <label key={k}>
                <input
                  type="checkbox"
                  name="rights"
                  value={k}
                  defaultChecked={
                    edit ? JSON.parse(edit.rights).includes(k) : i < 4
                  }
                />{" "}
                {v}
              </label>
            ))}
            <button className="primary" disabled={busy}>
              Salvar permissões
            </button>
            {edit && (
              <button type="button" className="ghost" onClick={() => E(null)}>
                Cancelar
              </button>
            )}
          </form>
          {d.map((x) => (
            <div className="row5" key={x.uid}>
              <b>
                @{x.login} · {x.title}
              </b>
              <button
                className="ghost"
                onClick={() => {
                  E(x);
                  window.scrollTo(0, 0);
                }}
              >
                Editar
              </button>
              <button
                className="ghost"
                onClick={() =>
                  confirm("Restaurar permissões padrão?") &&
                  act("team", { ...x, rights: [], remove: true }).then(() =>
                    E(null),
                  )
                }
              >
                Restaurar padrão
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
