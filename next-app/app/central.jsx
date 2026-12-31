"use client";
import { useEffect, useState, useRef } from "react";
import {
  Radio,
  Gift,
  ChartColumn,
  Bell,
  Activity,
  Clock,
  Power,
  RefreshCw,
  Bot,
  Users,
  Download,
  Upload,
  Trash2,
  ExternalLink,
  Timer,
  ChevronRight,
} from "lucide-react";
import { api } from "./common";
import { TimeLive } from "./extras";
const date = (t) =>
  new Date(t).toLocaleString("pt-BR", {
    timeZone: "America/Cuiaba",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const tabs = [
  "Ao vivo",
  "Mensagens",
  "Sorteios",
  "Estatísticas",
  "Notificações",
  "Sistema",
];
const icons = [Radio, Clock, Gift, ChartColumn, Bell, Activity];
function Log({ items }) {
  return (
    <div className="feed4">
      {!items.length && <p>Aguardando atividade.</p>}
      {items.map((e, i) => (
        <div key={e.id || i}>
          <time>{date(e.stamp)}</time>
          <span>
            <b>{e.actor}</b> {e.detail || e.command}
          </span>
        </div>
      ))}
    </div>
  );
}
export default function Central({ user, channel: c, msg, go, refresh }) {
  const [tab, T] = useState(0),
    [d, D] = useState(),
    [busy, B] = useState(false),
    [health, H] = useState(null),
    [read, R] = useState(0);
  const seq = useRef(0),
    key = "iva-notices-" + user.id;
  const start = c?.live ? Date.parse(c.started) : 0;
  async function load() {
    const id = ++seq.current;
    try {
      const r = await api("/api/central?start=" + start);
      if (id === seq.current) D(r);
    } catch {
      if (id === seq.current) D(false);
    }
  }
  useEffect(() => {
    try {
      R(Number(localStorage.getItem(key)) || 0);
    } catch {}
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 12000);
    return () => {
      clearInterval(t);
      seq.current++;
    };
  }, [start, key]);
  async function run(action, fields = {}, bot = false) {
    B(true);
    try {
      await api(bot ? "/api/bot" : "/api/central", "POST", {
        action,
        ...fields,
      });
      await load();
      if (action === "restore") await refresh(true);
      msg("Alterações salvas.");
      return true;
    } catch (e) {
      msg(e.message, true);
    } finally {
      B(false);
    }
  }
  async function check() {
    H({});
    try {
      H(await api("/api/central?check=1"));
    } catch {
      H(null);
      msg("Não foi possível concluir o diagnóstico.", true);
    }
  }
  async function backup() {
    try {
      const data = await api("/api/central?backup=1"),
        a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      a.download = "ivachuk-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      msg(e.message, true);
    }
  }
  async function restore(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 5000000) throw Error();
      const data = JSON.parse(await f.text());
      if (data.version !== 4) throw Error();
      if (
        confirm(
          "Restaurar " +
            data.commands.length +
            " comandos? Dados com nomes iguais serão atualizados. A aparência será restaurada e as mensagens programadas serão substituídas e pausadas.",
        )
      )
        await run("restore", { data });
    } catch {
      msg("Use um backup 4.0 válido de até 5 MB.", true);
    }
  }
  if (!d)
    return (
      <section className="box">
        {d === false ? (
          <>
            <p>Central indisponível. Confira o acesso e a migração 0006.sql.</p>
            <button onClick={load}>Tentar novamente</button>
          </>
        ) : (
          "Carregando a Central…"
        )}
      </section>
    );
  const { bot, draw, events } = d,
    open = draw?.winner === null,
    unread = events.filter((e) => e.id > read).length;
  const lottery = (
    <section className="box">
      <h2>
        <Gift />
        Sorteio
      </h2>
      {draw && (
        <>
          <h3>{draw.title}</h3>
          <p>
            {draw.total} participante(s) ·{" "}
            {open
              ? "Entre com " + draw.word
              : draw.winner
                ? "Vencedor · @" + draw.winner
                : "Cancelado"}
          </p>
        </>
      )}
      {open ? (
        <div className="actions4">
          <button
            disabled={busy || !draw.total}
            className="primary"
            onClick={() =>
              confirm("Encerrar e sortear uma conta?") &&
              run("draw", { id: draw.id })
            }
          >
            Sortear
          </button>
          <button
            className="ghost"
            disabled={busy}
            onClick={() =>
              confirm("Cancelar o sorteio?") && run("cancel", { id: draw.id })
            }
          >
            Cancelar
          </button>
        </div>
      ) : tab === 2 ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await run("open", {
                title: f.title4.value,
                word: f.word.value.toLowerCase(),
              })
            )
              f.reset();
          }}
        >
          <label>
            Nome do sorteio
            <input
              required
              maxLength={90}
              name="title4"
              placeholder="Ex. Kit da comunidade"
            />
          </label>
          <label>
            Comando para participar
            <input
              name="word"
              required
              pattern="![A-Za-z0-9_]{1,32}"
              defaultValue="!participar"
            />
          </label>
          <button disabled={busy || !bot.enabled} className="primary">
            Abrir inscrições
          </button>
        </form>
      ) : (
        <button className="ghost" onClick={() => T(2)}>
          Novo sorteio <ChevronRight />
        </button>
      )}
      {tab === 2 && (
        <p>
          Ative o bot e informe o comando no chat. Cada conta participa uma vez.
          O resultado aparece nesta aba para a moderação anunciar.
        </p>
      )}
    </section>
  );
  return (
    <div className="central4">
      <div className="tabs4">
        {tabs.map((n, i) => {
          const Icon = icons[i];
          return (
            <button key={i} aria-pressed={tab === i} onClick={() => T(i)}>
              <Icon />
              {n}
              {i === 4 && unread > 0 && <b>{unread}</b>}
            </button>
          );
        })}
      </div>
      {tab === 0 && (
        <>
          <section className="box hero4">
            <div>
              <span className="status4">
                <Radio />
                {c?.live ? "AO VIVO" : c ? "OFFLINE" : "SEM DADOS"}
              </span>
              <h2>{c?.title || "Ivachuk"}</h2>
              <div className="actions4">
                {c?.live && (
                  <>
                    <span>{c.game}</span>
                    <span>
                      <Users /> {c.viewers}
                    </span>
                    <TimeLive channel={c} />
                    <span>{d.total} comandos na live</span>
                  </>
                )}
              </div>
            </div>
            <div className="quick4">
              <strong>
                <Bot /> {bot.enabled ? "Bot ativo" : "Bot pausado"}
              </strong>
              {!user.rights.includes("bot") ? null : bot.connected &&
                bot.status === "conectado" ? (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    run(bot.enabled ? "pause" : "enable", {}, true)
                  }
                >
                  <Power />
                  {bot.enabled ? "Pausar bot" : "Ativar bot"}
                </button>
              ) : (
                <button className="ghost" onClick={() => go(7)}>
                  Configurar bot
                </button>
              )}
            </div>
          </section>
          <div className="grid4">
            <div>
              <section className="box">
                <h2>
                  Chat da Twitch
                  <a
                    href="https://www.twitch.tv/popout/ivachuk/chat"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Abrir chat"
                  >
                    <ExternalLink />
                  </a>
                </h2>
                <iframe
                  title="Chat da Twitch"
                  src={
                    "https://www.twitch.tv/embed/ivachuk/chat?darkpopout&parent=" +
                    location.hostname
                  }
                />
              </section>
              <section className="box">
                <h2>Últimos comandos</h2>
                <Log items={d.recent} />
              </section>
            </div>
            <div>
              <section className="box">
                <h2>
                  <Timer />
                  Contadores
                </h2>
                {!d.counters.length && (
                  <p>
                    Use $(count) na resposta de um comando para criar um
                    contador.
                  </p>
                )}
                {d.counters.map((x) => (
                  <div className="row4" key={x.uid}>
                    <b>{x.name}</b>
                    <strong>{x.n}</strong>
                    <button
                      style={
                        user.rights.includes("bot") ? {} : { display: "none" }
                      }
                      className="ghost"
                      disabled={busy}
                      onClick={() => {
                        const a = prompt("Novo valor de " + x.name, x.n);
                        if (a !== null && /^\d{1,9}$/.test(a))
                          run("reset", { uid: x.uid, value: Number(a) }, true);
                      }}
                    >
                      Ajustar
                    </button>
                  </div>
                ))}
                <button className="ghost" onClick={() => go(1)}>
                  Gerenciar comandos
                </button>
              </section>
              {lottery}
              <section className="box">
                <h2>Últimos eventos</h2>
                <Log items={events.slice(0, 6)} />
                <button className="ghost" onClick={() => T(4)}>
                  Ver notificações
                </button>
              </section>
            </div>
          </div>
        </>
      )}
      {tab === 1 && (
        <div className="grid4">
          <section className="box">
            <h2>
              <Clock />
              Mensagem programada
            </h2>
            <p>
              Envio apenas em live com o bot ativo. Configure o Cron de um
              minuto na Cloudflare.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (
                  await run("timer", {
                    body: f.body4.value,
                    minutes: Number(f.minutes.value),
                  })
                )
                  f.reset();
              }}
            >
              <label>
                Mensagem
                <textarea
                  name="body4"
                  required
                  rows={4}
                  maxLength={400}
                  placeholder="Já entrou no Discord da comunidade?"
                />
              </label>
              <label>
                Intervalo em minutos
                <input
                  name="minutes"
                  type="number"
                  required
                  min={2}
                  max={1440}
                  defaultValue={15}
                />
              </label>
              <button className="primary" disabled={busy}>
                Adicionar mensagem
              </button>
            </form>
          </section>
          <section className="box">
            <h2>Programação · {d.timers.length}/20</h2>
            {!d.timers.length && <p>Nenhuma mensagem programada.</p>}
            {d.timers.map((t) => (
              <article key={t.id}>
                <p>{t.body}</p>
                <div className="actions4">
                  <b>{t.minutes} min</b>
                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => run("toggle", { id: t.id })}
                  >
                    {t.enabled ? "Pausar" : "Ativar"}
                  </button>
                  <button
                    aria-label="Excluir mensagem"
                    className="ghost"
                    disabled={busy}
                    onClick={() =>
                      confirm("Remover mensagem?") &&
                      run("remove", { id: t.id })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              </article>
            ))}
          </section>
        </div>
      )}
      {tab === 2 && lottery}
      {tab === 3 && (
        <>
          <p>Comandos aceitos nos últimos sete dias · Horário de Cuiabá</p>
          <div className="graphs4">
            {d.stats.map((a, i) => (
              <section className="box" key={i}>
                <h2>
                  {["Comandos", "Contas mais ativas", "Horários de pico"][i]}
                </h2>
                {!a.length && <p>Sem usos registrados.</p>}
                {a.map((x) => (
                  <article key={x.label}>
                    <div className="row4">
                      {x.label}
                      {i === 2 ? "h" : ""}
                      <b>{x.n}</b>
                    </div>
                    <div className="bar4">
                      <div style={{ width: (100 * x.n) / a[0].n + "%" }} />
                    </div>
                  </article>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
      {tab === 4 && (
        <section className="box">
          <h2>
            <Bell />
            Atividade e avisos
          </h2>
          <p>Até 60 eventos recentes · Horário de Cuiabá</p>
          <button
            className="ghost"
            disabled={!unread}
            onClick={() => {
              R(events[0].id);
              try {
                localStorage.setItem(key, events[0].id);
              } catch {}
            }}
          >
            Marcar como lidas
          </button>
          <Log items={events} />
        </section>
      )}
      {tab === 5 && (
        <div className="grid4">
          <section className="box">
            <h2>
              <Activity />
              Diagnóstico
            </h2>
            <p>
              Confira a integração do site e a última execução do agendador.
            </p>
            <button className="ghost" onClick={check}>
              <RefreshCw />
              Testar serviços
            </button>
            {health && !Object.keys(health).length && <p>Verificando…</p>}
            {Object.entries(health || {}).map(([k, v]) => (
              <div className="row4" key={k}>
                {k}
                <b style={{ color: v ? "#66dbab" : "#ff858d" }}>
                  {v ? "Operacional" : "Verificar"}
                </b>
              </div>
            ))}
            <p>
              Bot · {bot.status} {bot.report}
            </p>
          </section>
          <section className="box">
            <h2>Backup e restauração</h2>
            <p>
              Comandos, respostas, contadores, categorias, aparência e
              programação. Credenciais e sessões ficam de fora.
            </p>
            {user.role === "Streamer" ? (
              <>
                <button className="primary" onClick={backup}>
                  <Download />
                  Exportar backup
                </button>
                <label>
                  <Upload />
                  Restaurar arquivo JSON
                  <input
                    type="file"
                    accept=".json"
                    disabled={busy}
                    onChange={restore}
                  />
                </label>
              </>
            ) : (
              <p>Disponível para o streamer.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
