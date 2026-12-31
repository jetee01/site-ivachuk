"use client";
import { useEffect, useState, useRef } from "react";
import {
  Bell,
  Search,
  Maximize,
  ArrowLeft,
  ArrowRight,
  Settings2,
} from "lucide-react";
import { api } from "./common";
import { Sheet, TimeLive } from "./extras";
const time = (t) =>
  t
    ? new Date(t).toLocaleString("pt-BR", {
        timeZone: "America/Cuiaba",
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const url = "/api/six",
  read = (v) => url + "?view=" + v;
function useData(path, ms = 0) {
  const [state, S] = useState({}),
    [tick, T] = useState(0);
  useEffect(() => {
    if (!path) return;
    let end = false,
      timer;
    async function run() {
      try {
        const data = await api(path);
        if (!end) S({ path, data });
      } catch (e) {
        if (!end) S({ path, error: e.message });
      }
      if (ms && !end) timer = setTimeout(run, ms);
    }
    run();
    return () => {
      end = true;
      clearTimeout(timer);
    };
  }, [path, tick, ms]);
  const x = state.path === path ? state : {};
  return [x.data, () => T((i) => i + 1), x.error || "Carregando…"];
}
function usePref(key, fallback) {
  const [v, V] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  });
  return [
    v,
    (x) => {
      V(x);
      try {
        localStorage.setItem(key, JSON.stringify(x));
      } catch {}
    },
  ];
}
function Feed({ items = [] }) {
  return (
    <div className="feed6">
      {items.length
        ? items.map((x) => (
            <p key={x.id}>
              <small>
                {time(x.stamp)} · {x.actor}
              </small>
              <br />
              {x.detail}
            </p>
          ))
        : "Sem eventos recentes."}
    </div>
  );
}
export function Tools({ user, sections, pages, go, pick, list, can }) {
  const [tab, T] = useState(""),
    [q, Q] = useState(""),
    [keys, K] = usePref("iva-keys-" + user.id, { 13: "s", 8: "l", 1: "c" }),
    [seen, R] = usePref("iva-notices-" + user.id, 0);
  const [events, , err] = useData(read("alerts"), 15000),
    n = events?.filter((x) => x.id > seen).length || 0;
  const term = q.toLowerCase().trim(),
    [query, F] = useState("");
  useEffect(() => {
    const t = setTimeout(() => F(term), 300);
    return () => clearTimeout(t);
  }, [term]);
  const [people] = useData(
    tab === "Buscar" && can("access") && query
      ? "/api/access?q=" + encodeURIComponent(query)
      : null,
  );
  useEffect(() => {
    function on(e) {
      if (document.querySelector("dialog[open]")) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "k") {
        e.preventDefault();
        if (document.fullscreenElement) document.exitFullscreen();
        T("Buscar");
        return;
      }
      if (
        !e.altKey ||
        e.repeat ||
        e.target.closest("input,textarea,select,[contenteditable]")
      )
        return;
      const i = sections.find((i) => keys[i] === k);
      if (i !== undefined) {
        e.preventDefault();
        go(i);
      }
    }
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  });
  const close = () => {
    T("");
    Q("");
  };
  return (
    <>
      <button
        aria-label="Buscar"
        title="Buscar • Ctrl+K"
        onClick={() => T("Buscar")}
      >
        <Search />
      </button>
      <button
        className="bell6"
        aria-label="Notificações"
        onClick={() => T("Notificações")}
      >
        <Bell />
        {n > 0 && <b>{n}</b>}
      </button>
      {tab && (
        <Sheet title={tab} close={close}>
          <div className="six">
            {tab === "Notificações" ? (
              <>
                <button onClick={() => R(events?.[0]?.id || seen)}>
                  Marcar como lidas ({n})
                </button>
                {events ? <Feed items={events} /> : err}
              </>
            ) : tab === "Atalhos" ? (
              <>
                <p>Use Alt + uma letra. Apague a letra para desativar.</p>
                {sections.map((i) => (
                  <label key={i} className="r6">
                    {pages[i]}
                    <input
                      style={{ maxWidth: 58 }}
                      maxLength={1}
                      value={keys[i] || ""}
                      onChange={(e) => {
                        const k = e.target.value.toLowerCase();
                        if (/^[a-z]?$/.test(k))
                          K({
                            ...Object.fromEntries(
                              Object.entries(keys).filter(([_, v]) => v !== k),
                            ),
                            [i]: k,
                          });
                      }}
                    />
                  </label>
                ))}
              </>
            ) : (
              <>
                <input
                  ref={(x) => x?.focus()}
                  type="search"
                  placeholder="Comandos, páginas, pessoas, configurações…"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
                <button onClick={() => T("Atalhos")}>
                  <Settings2 />
                  Personalizar atalhos
                </button>
                <div className="results6">
                  {sections
                    .filter((i) =>
                      (
                        pages[i] +
                        (i === 16 ? " metas filtros alertas sessões" : "")
                      )
                        .toLowerCase()
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .includes(
                          term.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
                        ),
                    )
                    .map((i) => (
                      <button
                        key={i}
                        onClick={() => {
                          go(i);
                          close();
                        }}
                      >
                        {pages[i]}{" "}
                        <small>
                          {keys[i] && "Alt + " + keys[i].toUpperCase()}
                        </small>
                      </button>
                    ))}
                  {people?.items.map((x) => (
                    <details key={x.login}>
                      <summary>
                        @{x.login} · {x.online ? "Online" : "Offline"}
                      </summary>
                      Último login · {time(x.lastLogin)}
                    </details>
                  ))}
                  {list
                    .filter((x) => x.name.includes(term))
                    .slice(0, 15)
                    .map((x) => (
                      <button
                        key={x.uid}
                        onClick={() => {
                          pick(x.name);
                          close();
                        }}
                      >
                        {x.name}
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
export function Changes({ items }) {
  const [uid, U] = useState(""),
    [rows, , err] = useData(
      uid ? read("changes&uid=" + encodeURIComponent(uid)) : null,
    );
  return (
    <div className="six">
      <select
        aria-label="Comparar alterações"
        value={uid}
        onChange={(e) => U(e.target.value)}
      >
        <option value="">Comparar versões de um comando</option>
        {[
          ...new Map(
            items.filter((x) => x.uid).map((x) => [x.uid, x.name]),
          ).entries(),
        ].map(([id, n]) => (
          <option value={id} key={id}>
            {n}
          </option>
        ))}
      </select>
      {uid &&
        (rows
          ? rows.map((x) => {
              const prev = rows.find((p) => p.id === x.prev);
              return (
                <details key={x.id}>
                  <summary>
                    {time(x.at_ms)} · {x.actor || "Inicial"} · {x.name}
                  </summary>
                  {Object.entries({
                    name: "Comando",
                    label: "Categoria",
                    description: "Descrição",
                    example: "Exemplo",
                    state: "Estado",
                    chat: "Resposta e regras",
                  }).map(([k, label]) => {
                    const show = (y) =>
                      k === "state"
                        ? { "-1": "Removido", 0: "Pausado", 1: "Ativo" }[y] ||
                          "—"
                        : y || "—";
                    return (
                      prev?.[k] !== x[k] && (
                        <p key={k}>
                          <b>{label}</b>
                          <br />
                          <del>{show(prev?.[k])}</del> → {show(x[k])}
                        </p>
                      )
                    );
                  })}
                </details>
              );
            })
          : err)}
    </div>
  );
}
const templates = {
  welcome: "Boas-vindas • primeira mensagem da live",
  follow: "Novo seguidor",
  subscribe: "Nova inscrição",
  raid: "Raid",
  cheer: "Bits",
};
function Studio({ send }) {
  const [d, reload, error] = useData(read("config")),
    [sessions, refresh] = useData(read("sessions"), 30000);
  const [goals, G] = useState(null);
  if (!d) return <p>{error}</p>;
  const s = d.settings,
    items = goals || d.goals,
    act = (b) => send(b, reload);
  return (
    <div className="grid6">
      <article>
        <h2>Conexões</h2>
        {[["twitch", "Twitch", "/auth/login?studio=1"]].map(
          ([service, name, href]) => {
            const on = d.services.some((x) => x.service === service);
            return (
              <div className="r6" key={service}>
                <strong>{name}</strong>
                <a href={href}>{on ? "Renovar" : "Autorizar"}</a>
                {on && (
                  <button
                    onClick={() =>
                      confirm("Remover acesso salvo de " + name + "?") &&
                      act({ action: "unlink", service })
                    }
                  >
                    Desconectar
                  </button>
                )}
              </div>
            );
          },
        )}
        <p>
          O bot precisa estar ativo para ler o chat e enviar mensagens. Autorize
          a Twitch aqui para usar metas automáticas e filtros com punições.
        </p>
        <h3>Eventos da Twitch</h3>
        {Object.keys(templates)
          .slice(1)
          .map((kind) => {
            const hook = d.hooks.find((x) => x.kind === kind);
            return (
              <div className="r6" key={kind}>
                {templates[kind]} · {hook?.status || "desligado"}
                <button
                  onClick={() => act({ action: "hook", kind, remove: !!hook })}
                >
                  {hook ? "Desativar" : "Ativar"}
                </button>
              </div>
            );
          })}
        <button onClick={reload}>Atualizar conexões</button>
      </article>
      <article className="tall6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.target));
            act({
              action: "config",
              settings: { ...f, length: +f.length, seconds: +f.seconds },
            });
          }}
        >
          <h2>Mensagens automáticas</h2>
          <p>
            Use $(user) e $(channel). Para raids, bits ou nível da inscrição,
            use $(amount). Deixe em branco para silenciar.
          </p>
          {Object.entries(templates).map(([k, n]) => (
            <label key={k}>
              {n}
              <input name={k} maxLength={400} defaultValue={s[k]} />
            </label>
          ))}
          <h2>Proteção do chat</h2>
          <p>
            Com o monitor ou filtro ligado, as mensagens ficam disponíveis por
            até cinco minutos. A limpeza depende do Cron.
          </p>
          {Object.entries({
            monitor: "Mostrar mensagens na moderação",
            filter: "Ativar filtro",
            links: "Bloquear links",
            repeat: "Bloquear 3 repetições em 15 segundos",
          }).map(([k, n]) => (
            <label key={k}>
              <input type="checkbox" name={k} defaultChecked={!!s[k]} />
              {n}
            </label>
          ))}
          <label>
            Limite de caracteres • 0 desativa
            <input
              type="number"
              min="0"
              max="500"
              name="length"
              defaultValue={s.length || 0}
            />
          </label>
          <label>
            Termos bloqueados • um por linha
            <textarea
              name="terms"
              maxLength={3000}
              defaultValue={s.terms?.join("\n")}
            />
          </label>
          <label>
            Ação
            <select name="response" defaultValue={s.response || "log"}>
              <option value="log">Só registrar</option>
              <option value="delete">Apagar mensagem</option>
              <option value="timeout">Timeout</option>
            </select>
          </label>
          <label>
            Timeout em segundos
            <input
              type="number"
              min="1"
              max="3600"
              name="seconds"
              defaultValue={s.seconds || 60}
            />
          </label>
          <button className="hot6">Salvar mensagens e proteção</button>
        </form>
      </article>
      <article>
        <h2>Metas da live</h2>
        <p>
          O Modo Streamer mostra o progresso. Seguidores e inscritos são
          atualizados pelo Cron.
        </p>
        {items.map((x, i) => {
          const change = (diff) =>
            G(items.map((y, j) => (i === j ? { ...y, ...diff } : y)));
          return (
            <div key={i} className="sub6">
              <input
                placeholder="Nome da meta"
                value={x.name}
                onChange={(e) => change({ name: e.target.value })}
              />
              <select
                aria-label="Tipo de meta"
                value={x.type}
                onChange={(e) => change({ type: e.target.value })}
              >
                <option value="manual">Personalizada</option>
                <option value="followers">Seguidores</option>
                <option value="subs">Inscritos</option>
              </select>
              <div className="r6">
                {x.type === "manual" && (
                  <label>
                    Atual
                    <input
                      type="number"
                      min="0"
                      value={x.value}
                      onChange={(e) => change({ value: +e.target.value })}
                    />
                  </label>
                )}
                <label>
                  Objetivo
                  <input
                    type="number"
                    min="1"
                    value={x.target}
                    onChange={(e) => change({ target: +e.target.value })}
                  />
                </label>
                <button onClick={() => G(items.filter((_, j) => j !== i))}>
                  Remover
                </button>
              </div>
            </div>
          );
        })}
        <div className="r6">
          <button
            disabled={items.length >= 10}
            onClick={() =>
              G([...items, { name: "", type: "manual", value: 0, target: 100 }])
            }
          >
            + Meta
          </button>
          <button
            className="hot6"
            onClick={() => act({ action: "goals", goals: items })}
          >
            Salvar metas
          </button>
        </div>
      </article>
      <article className="wide6">
        <h2>Sessões ativas</h2>
        {sessions?.map((x) => (
          <div className="r6 sub6" key={x.id}>
            <b>
              {x.login || "Sem identificação"} {x.current ? "· Aqui" : ""}
            </b>
            <small>
              Entrada {time(x.stamp)} · Atividade {time(x.seen_at)} · Expira{" "}
              {time(x.expires)}
            </small>
            <button
              onClick={() =>
                confirm("Encerrar esta sessão?") &&
                send({ action: "revoke", id: x.id }, () =>
                  x.current ? location.reload() : refresh(),
                )
              }
            >
              Encerrar sessão
            </button>
          </div>
        ))}
      </article>
    </div>
  );
}
function Stats() {
  const [days, D] = useState(7),
    [day, A] = useState(null),
    [hint, H] = useState(""),
    [pair, P] = useState([0, 1]);
  const [d, , error] = useData(read("stats&days=" + days));
  if (!d) return <p>{error}</p>;
  const dates = Array.from({ length: days }, (_, i) => d.today - days + i + 1),
    label = (n) =>
      new Date(n * 86400000).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        timeZone: "UTC",
      });
  const table = Array.from({ length: 7 }, () => Array(24).fill(0)),
    hits = {};
  for (const x of d.heat) {
    table[(x.day + 4) % 7][x.hour] += x.n;
    hits[x.day] = (hits[x.day] || 0) + x.n;
  }
  const max = Math.max(1, ...Object.values(hits)),
    peak = Math.max(1, ...table.flat()),
    current = day || d.today;
  return (
    <div className="grid6">
      <article className="wide6">
        <div className="r6">
          <h2>Comandos usados no chat</h2>
          {[1, 7, 30, 90].map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => {
                D(n);
                A(null);
                H("");
                P([0, 1]);
              }}
            >
              {n}d
            </button>
          ))}
        </div>
        <div className="bars6">
          {dates.map((n) => (
            <button
              key={n}
              title={label(n) + " · " + (hits[n] || 0)}
              aria-label={label(n)}
              aria-pressed={current === n}
              style={{ height: 5 + (95 * (hits[n] || 0)) / max + "%" }}
              onClick={() => A(n)}
            />
          ))}
        </div>
        <div className="r6">
          <small>{label(dates[0])}</small>
          <b>
            {label(current)} · {hits[current] || 0} usos ·{" "}
            {d.traffic.find((x) => x.day === current)?.n || 0} visitas ao site
          </b>
          <small>Hoje</small>
        </div>
      </article>
      <article className="wide6">
        <h2>Atividade por horário</h2>
        <p>{hint || "Selecione uma célula para ver o total de usos."}</p>
        <div style={{ overflowX: "auto" }}>
          <div className="heat6">
            <span />
            {table[0].map((_, i) => (
              <small key={i}>{i}</small>
            ))}
            {table.map((hours, i) => {
              const day = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][i];
              return [
                <small key={"d" + i}>{day}</small>,
                ...hours.map((n, h) => {
                  const text = day + " · " + h + "h · " + n + " usos";
                  return (
                    <button
                      key={text}
                      aria-label={text}
                      title={text}
                      onClick={() => H(text)}
                      onMouseEnter={() => H(text)}
                      style={{
                        background:
                          "rgba(245,28,56," + (0.07 + (0.93 * n) / peak) + ")",
                      }}
                    />
                  );
                }),
              ];
            })}
          </div>
        </div>
        <small>
          Quanto mais forte o vermelho, maior o uso. O histórico anterior à
          migração pode estar incompleto.
        </small>
      </article>
      {pair.map((v, i) => {
        const l = d.lives[v];
        return (
          <article key={i}>
            <h2>Transmissão {i ? "B" : "A"}</h2>
            {d.lives.length ? (
              <select
                value={v}
                aria-label={"Live " + i}
                onChange={(e) =>
                  P(pair.map((x, j) => (i === j ? +e.target.value : x)))
                }
              >
                {d.lives.map((x, j) => (
                  <option key={j} value={j}>
                    {time(x.start)} · {x.title}
                  </option>
                ))}
                {!l && <option value={v}>Escolha uma live</option>}
              </select>
            ) : null}
            {l ? (
              <>
                <p>{l.title}</p>
                <strong className="metric6">
                  {l.peak} <small>pico de público</small>
                </strong>
                <p>
                  {l.hits} comandos ·{" "}
                  {Math.max(
                    0,
                    Math.round(
                      ((l.ended || l.seen) - Date.parse(l.start)) / 60000,
                    ),
                  )}{" "}
                  min observados
                </p>
              </>
            ) : (
              <p>Selecione um período com mais transmissões.</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
function Mod({ user, send, mini }) {
  const [d, reload, error] = useData(read("mod"), mini ? 12000 : 7000),
    [login, L] = useState(""),
    [reason, R] = useState(""),
    [duration, T] = useState(60);
  if (!d) return <p>{error}</p>;
  const act = (action, message, target = login) => {
    const who = target.replace(/^@/, "").trim();
    if (
      confirm(
        {
          shield: "Ativar Escudo",
          normal: "Desativar Escudo",
          ban: "Banir",
          unban: "Desbanir",
          delete: "Excluir mensagem",
          timeout: "Timeout de " + duration + "s",
        }[action] +
          (["normal", "shield"].includes(action) ? "" : " · @" + who) +
          "?",
      )
    )
      send({ action, login: who, reason, duration, message }, reload);
  };
  return (
    <div className={mini ? "" : "grid6"}>
      <article>
        <h2>Controle do chat</h2>
        <small>
          Último estado pedido pelo painel · Escudo{" "}
          {d.shield ? "ligado" : "desligado"}
        </small>
        {!user.modAuth ? (
          <a href="/auth/login?mod=1">Autorizar moderação na Twitch</a>
        ) : (
          <>
            <div className="r6">
              <button className="hot6" onClick={() => act("shield")}>
                Ativar Escudo
              </button>
              <button onClick={() => act("normal")}>Desativar</button>
            </div>
            <label>
              Conta
              <input
                placeholder="@usuário"
                value={login}
                onChange={(e) => L(e.target.value)}
              />
            </label>
            <label>
              Motivo
              <input
                value={reason}
                maxLength={300}
                onChange={(e) => R(e.target.value)}
              />
            </label>
            <label>
              Segundos de timeout
              <input
                type="number"
                min="1"
                max="1209600"
                value={duration}
                onChange={(e) => T(+e.target.value)}
              />
            </label>
            <div className="r6">
              {["Timeout", "Ban", "Unban"].map((a) => (
                <button
                  key={a}
                  disabled={!reason.trim() || !login}
                  onClick={() => act(a.toLowerCase())}
                >
                  {a}
                </button>
              ))}
            </div>
          </>
        )}
      </article>
      {!mini && (
        <>
          <article>
            <h2>Mensagens recentes</h2>
            <p>
              {d.monitor
                ? "Escolha o usuário ou preencha o motivo e apague uma mensagem."
                : "O streamer pode ativar o monitor no Estúdio."}
            </p>
            <div className="feed6">
              {d.messages.map((x) => (
                <div className="sub6" key={x.id}>
                  <p>
                    <b>@{x.login}</b> {x.body}
                  </p>
                  {!x.protected && user.modAuth && (
                    <>
                      <button onClick={() => L(x.login)}>Selecionar</button>{" "}
                      <button
                        disabled={!reason.trim()}
                        onClick={() => act("delete", x.id, x.login)}
                      >
                        Apagar
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          </article>
          <article className="wide6">
            <h2>Histórico de moderação</h2>
            {!d.actions.length && <p>Nenhuma ação registrada pelo painel.</p>}
            {d.actions.map((x) => (
              <p className="sub6" key={x.id}>
                <small>
                  {time(x.stamp)} · {x.actor} · {x.status}
                </small>
                <br />
                {x.action} {x.duration ? x.duration + "s" : ""} · @{x.target} ·{" "}
                {x.reason}
              </p>
            ))}
          </article>
        </>
      )}
    </div>
  );
}
const elapsed = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export function Markers({ start, user, live = false }) {
  const [rows, reload, error] = useData(
    start ? read("markers&start=" + encodeURIComponent(start)) : null,
    live ? 12000 : 0,
  );
  const [name, N] = useState(""),
    [busy, B] = useState(false),
    [notice, F] = useState("");
  async function act(body) {
    if (busy) return;
    B(true);
    F("");
    try {
      await api(url, "POST", body);
      if (body.action === "mark") N("");
      reload();
      F(body.action === "mark" ? "Momento salvo." : "Marcador removido.");
    } catch (e) {
      F(e.message);
    } finally {
      B(false);
    }
  }
  function download() {
    const lines = rows.map(
      (x) => elapsed(x.seconds) + "   " + x.label + "  · @" + x.actor,
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
    );
    link.download =
      "ivachuk-" + start.slice(0, 19).replaceAll(":", "-") + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div className="six marks7">
      {!live && <h3>Momentos da live</h3>}
      {live &&
        (start ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act({
                action: "mark",
                start,
                request: crypto.randomUUID(),
                label: name.trim() || "Destaque",
                back: Number(e.nativeEvent.submitter?.value || 0),
              });
            }}
          >
            <label>
              Título opcional
              <input
                value={name}
                maxLength={120}
                onChange={(e) => N(e.target.value)}
                placeholder="Ex. Vitória na última rodada"
              />
            </label>
            <div className="r6">
              <button className="hot6" value="0" disabled={busy}>
                Marcar agora
              </button>
              <button value="30" disabled={busy}>
                Há 30 s
              </button>
            </div>
          </form>
        ) : (
          <p>Os marcadores ficam disponíveis quando a live começa.</p>
        ))}
      <div role="status">{notice}</div>
      {start &&
        (!rows ? (
          <p>{error}</p>
        ) : !rows.length ? (
          <p>Sem marcadores nesta transmissão.</p>
        ) : (
          <>
            <div className="r6">
              <small>{rows.length} momento(s)</small>
              <button onClick={download}>Exportar TXT</button>
            </div>
            <div className="feed6">
              {[...rows].reverse().map((x) => (
                <div className="r6 sub6" key={x.id}>
                  <div>
                    <time>{elapsed(x.seconds)}</time> <b>{x.label}</b>
                    <br />
                    <small>@{x.actor}</small>
                  </div>
                  {x.mine || user.role === "Streamer" ? (
                    <button
                      disabled={busy}
                      onClick={() =>
                        confirm("Excluir este marcador?") &&
                        act({ action: "unmark", id: x.id })
                      }
                    >
                      Excluir
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        ))}
      <small>
        Horários desde o início da live. Visíveis à equipe com acesso à Central.
      </small>
    </div>
  );
}
function Obs({ send, counters }) {
  const [note, N] = useState("");
  async function copy(value) {
    try {
      const d = await api("/api/five?tab=obs");
      await navigator.clipboard.writeText(
        location.origin +
          "/obs.html#" +
          new URLSearchParams({ key: d.key, ...value }),
      );
      N("Link privado copiado.");
    } catch {
      N("Não foi possível copiar. Confira o acesso.");
    }
  }
  return (
    <>
      <p>Copie a URL para a fonte de navegador do OBS.</p>
      <div className="r6">
        <button onClick={() => copy({})}>Alerta</button>
        <button onClick={() => copy({ winner: 1 })}>Vencedor</button>
        {counters.map((x) => (
          <button key={x.uid} onClick={() => copy({ counter: x.uid })}>
            {x.name}
          </button>
        ))}
      </div>
      <small>{note}</small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (confirm("Exibir no OBS?"))
            send(
              { action: "alert", title: e.target.elements.title.value },
              null,
              "/api/five",
            );
        }}
      >
        <input
          name="title"
          maxLength={85}
          required
          placeholder="Mensagem no overlay"
        />
        <button>Exibir alerta</button>
      </form>
    </>
  );
}
const initial = [
  "Live",
  "Chat",
  "Bot",
  "Metas",
  "Contadores",
  "Sorteio",
  "Momentos",
  "Eventos",
  "Moderação",
  "OBS",
];
function Monitor({ user, channel: c, can, send }) {
  const ref = useRef(),
    [stored, save] = usePref("iva-layout-" + user.id, {
      order: initial,
      size: { Live: 2 },
    }),
    [edit, E] = useState(false);
  const [d, refresh, err] = useData(
      "/api/central?start=" + (c?.live ? Date.parse(c.started) : 0),
      12000,
    ),
    [live, , issue] = useData(read("live"), 15000);
  const enabled = initial.filter((k) =>
    k === "Moderação" ? can("moderate") : k === "OBS" ? can("obs") : true,
  );
  const order7 = [...new Set([...(stored.order || []), ...initial])].filter(
    (k) => enabled.includes(k),
  );
  const hidden = (stored.hidden || []).filter(
    (k) => enabled.includes(k) && k !== "Live",
  );
  const layout = { order: order7, size: stored.size || {}, hidden };
  const move = (name, step) => {
    const order = layout.order.filter((k) => !hidden.includes(k)),
      i = order.indexOf(name),
      j = i + step;
    if (j >= 0 && j < order.length) {
      order.splice(i, 1);
      order.splice(j, 0, name);
      save({ ...layout, order: [...order, ...hidden] });
    }
  };
  if (!d || !live) return <p>{!d ? err : issue}</p>;
  const { bot, draw, counters } = d,
    run = (b) => send(b, refresh, "/api/central");
  const widgets = {
    Live: (
      <>
        <span className="tag6">
          {c?.live ? "● AO VIVO" : c ? "OFFLINE" : "SEM SINAL"}
        </span>
        <h3>{c?.title || "Ivachuk"}</h3>
        <p>
          {c?.game} {c?.live && <TimeLive channel={c} />}
        </p>
        <div className="metric6">
          {c?.viewers ?? "—"} <small>assistindo</small>{" "}
          {Math.max(live.peak, c?.viewers || 0)} <small>pico</small>
        </div>
        <p>{d.total} usos de comandos nesta live</p>
      </>
    ),
    Chat: (
      <>
        <a
          href="https://www.twitch.tv/popout/ivachuk/chat?popout="
          target="_blank"
          rel="noreferrer"
        >
          Abrir chat em outra janela ↗
        </a>
        <iframe
          title="Chat da Twitch"
          src={
            "https://www.twitch.tv/embed/ivachuk/chat?darkpopout&parent=" +
            location.hostname
          }
        />
      </>
    ),
    Bot: (
      <>
        <b>
          {bot.enabled ? "Ativo" : "Pausado"} · {bot.status}
        </b>
        <p>{bot.report || bot.login}</p>
        {can("bot") && (
          <button
            disabled={!bot.connected}
            onClick={() =>
              send(
                { action: bot.enabled ? "pause" : "enable" },
                refresh,
                "/api/bot",
              )
            }
          >
            {bot.enabled ? "Pausar" : "Ativar"} bot
          </button>
        )}
      </>
    ),
    Metas: live.goals.length ? (
      live.goals.map((x, i) => (
        <div className="sub6" key={i}>
          <b>{x.name}</b> · {x.value ?? "—"} / {x.target}
          <progress value={x.value ?? 0} max={x.target} />
        </div>
      ))
    ) : (
      <p>Configure as metas no Estúdio.</p>
    ),
    Contadores: counters.length ? (
      counters.map((x) => (
        <div className="r6" key={x.uid}>
          <b>
            {x.name} · {x.n}
          </b>
          {can("bot") &&
            [-1, 1].map((delta) => (
              <button
                key={delta}
                onClick={() =>
                  send({ action: "adjust", uid: x.uid, delta }, refresh)
                }
              >
                {delta === 1 ? "+1" : "−1"}
              </button>
            ))}
        </div>
      ))
    ) : (
      <p>Use $(count) em uma resposta ativa.</p>
    ),
    Sorteio: (
      <>
        {draw && (
          <p>
            {draw.title} · {draw.word} · {draw.total} participantes{" "}
            {draw.winner && " · @" + draw.winner}
          </p>
        )}
        {draw?.winner === null ? (
          <div className="r6">
            <button
              disabled={!draw.total}
              onClick={() =>
                confirm("Sortear agora?") &&
                run({ action: "draw", id: draw.id })
              }
            >
              Sortear
            </button>
            <button
              onClick={() =>
                confirm("Cancelar sorteio?") &&
                run({ action: "cancel", id: draw.id })
              }
            >
              Cancelar
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run({
                action: "open",
                ...Object.fromEntries(new FormData(e.target)),
              });
            }}
          >
            <input required name="title" maxLength={90} placeholder="Prêmio" />
            <input required name="word" defaultValue="!participar" />
            <button>Abrir sorteio</button>
          </form>
        )}
      </>
    ),
    Momentos: (
      <Markers
        key={c?.started || "off"}
        live
        start={c?.live ? c.started : null}
        user={user}
      />
    ),
    Eventos: <Feed items={d.events} />,
    Moderação: can("moderate") && <Mod user={user} send={send} mini />,
    OBS: can("obs") && <Obs {...{ send, counters }} />,
  };
  return (
    <div className="monitor6" ref={ref}>
      <div className="r6 toolbar6">
        <strong>
          IVACHUK <span> / LIVE</span>
        </strong>
        <button onClick={() => E(!edit)}>
          {edit ? "Concluir" : "Organizar"}
        </button>
        {edit && (
          <button onClick={() => save({ order: initial, size: { Live: 2 } })}>
            Restaurar
          </button>
        )}
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : ref.current
                  .requestFullscreen?.()
                  .catch(() => alert("Use F11 neste navegador."))
          }
        >
          <Maximize />
          Tela cheia
        </button>
      </div>
      {edit && (
        <div className="pick7">
          <div className="r6">
            <strong>Blocos visíveis</strong>
            <button onClick={() => save({ ...layout, hidden: [] })}>
              Mostrar todos
            </button>
            <button
              onClick={() =>
                save({
                  ...layout,
                  hidden: enabled.filter(
                    (k) =>
                      !["Live", "Chat", "Momentos", "Contadores"].includes(k),
                  ),
                })
              }
            >
              Foco no jogo
            </button>
          </div>
          <div className="r6">
            {enabled
              .filter((k) => k !== "Live")
              .map((k) => (
                <button
                  key={k}
                  aria-pressed={!hidden.includes(k)}
                  onClick={() =>
                    save({
                      ...layout,
                      hidden: hidden.includes(k)
                        ? hidden.filter((x) => x !== k)
                        : [...hidden, k],
                    })
                  }
                >
                  {k}
                </button>
              ))}
          </div>
        </div>
      )}
      <div className="grid6">
        {layout.order
          .filter((k) => widgets[k] && !hidden.includes(k))
          .map((k) => (
            <article key={k} className={"card6 size" + (layout.size[k] || 1)}>
              <div className="r6">
                <h2>{k}</h2>
                {edit && (
                  <>
                    <button title="Mover para trás" onClick={() => move(k, -1)}>
                      <ArrowLeft />
                    </button>
                    <button
                      title="Mover para frente"
                      onClick={() => move(k, 1)}
                    >
                      <ArrowRight />
                    </button>
                    <button
                      onClick={() =>
                        save({
                          ...layout,
                          size: {
                            ...layout.size,
                            [k]: ((layout.size[k] || 1) % 3) + 1,
                          },
                        })
                      }
                    >
                      Largura {layout.size[k] || 1}/3
                    </button>
                  </>
                )}
              </div>
              {widgets[k]}
            </article>
          ))}
      </div>
    </div>
  );
}
export function Six(props) {
  const [busy, B] = useState(false);
  async function send(b, refresh, path = url) {
    if (busy) return;
    B(true);
    try {
      await api(path, "POST", b);
      refresh?.();
      props.msg("Alteração concluída.");
    } catch (e) {
      if (document.fullscreenElement) alert(e.message);
      else props.msg(e.message, true);
    } finally {
      B(false);
    }
  }
  const Page = [Monitor, Stats, Mod, Studio][props.view - 13];
  return (
    <div className="six" aria-busy={busy}>
      <Page {...props} send={send} />
    </div>
  );
}
