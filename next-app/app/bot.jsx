"use client";
import { useState, useEffect } from "react";
import {
  Bot,
  RefreshCw,
  Power,
  Copy,
  ExternalLink,
  Radio,
  RotateCcw,
} from "lucide-react";
import { api } from "./common";
const sample = {
  user: "JeTe",
  channel: "ivachuk",
  target: "amigo",
  args: "@amigo",
  count: 1,
  game: "Escape from Tarkov",
  title: "Live de hoje",
  viewers: 14,
  uptime: "2h 5min",
  command: "!comando",
};
const roles = {
  all: "Todos",
  sub: "Inscritos e moderação",
  vip: "VIPs e moderação",
  mod: "Moderação e streamer",
  owner: "Somente o streamer",
};
export function Rules({ editor }) {
  const names = [
    "Usuário",
    "Canal",
    "Alvo",
    "Argumentos",
    "Contador",
    "Jogo",
    "Título da live",
    "Espectadores",
    "Tempo ao vivo",
    "Comando",
  ];
  const [data, simulate] = useState({
    ...sample,
    count: (editor.count || 0) + 1,
    command: editor.name || sample.command,
  });
  const [variable, V] = useState("user");
  const [alternatives, change] = useState(
    editor.chat?.choices?.join("\n") || "",
  );
  const [reply, set] = useState(editor.chat?.reply || "");
  return (
    <fieldset className="chatRule">
      <legend>
        <Bot /> Resposta no chat
      </legend>
      <label>
        Mensagem automática
        <textarea
          name="reply"
          rows="3"
          maxLength="400"
          placeholder="Deixe em branco para manter só no catálogo."
          value={reply}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {/\$\((song|artist|queue)\)/i.test(reply + "\n" + alternatives) && (
        <p role="alert">
          Variável descontinuada. O bot ignora as respostas que a utilizam.
          Substitua a variável para reativá-las.
        </p>
      )}
      <div className="six">
        <div className="r6">
          <select
            aria-label="Variável"
            value={variable}
            onChange={(e) => V(e.target.value)}
          >
            {Object.keys(sample).map((k, i) => (
              <option key={k} value={k}>
                {names[i]} · $({k})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              set(
                (
                  reply +
                  (reply && !reply.endsWith(" ") ? " " : "") +
                  "$(" +
                  variable +
                  ")"
                ).slice(0, 400),
              )
            }
          >
            Inserir
          </button>
        </div>
        <small>Exemplo · {data[variable]}</small>
        <details>
          <summary>Simular resposta sem enviar</summary>
          <div className="pair">
            {Object.keys(data).map((k, i) => (
              <label key={k}>
                {names[i]}
                <input
                  value={data[k]}
                  onChange={(e) => simulate({ ...data, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </details>
        <div className="demoReply" aria-live="polite">
          {reply.replace(/\$\((\w+)\)/g, (m, k) =>
            Object.hasOwn(data, k) ? data[k] : m,
          ) || "Digite uma resposta para ver a prévia."}
        </div>
        <div className="pair">
          <label>
            Das
            <input type="time" name="from" defaultValue={editor.chat?.from} />
          </label>
          <label>
            Até
            <input type="time" name="until" defaultValue={editor.chat?.until} />
          </label>
        </div>
        <small>
          Horário de Cuiabá. Deixe os dois campos vazios para liberar o dia
          todo.
        </small>
      </div>
      <div className="pair">
        <label>
          Quem pode usar
          <select name="access" defaultValue={editor.chat?.access || "all"}>
            {Object.entries(roles).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Intervalo em segundos
          <input
            type="number"
            name="delay"
            min="0"
            max="3600"
            step="1"
            defaultValue={editor.chat?.delay ?? 10}
          />
        </label>
      </div>
      <label>
        Outras respostas aleatórias
        <textarea
          rows={3}
          name="choices"
          value={alternatives}
          onChange={(e) => change(e.target.value)}
          placeholder="Até 8 alternativas, uma por linha"
        />
      </label>
      <div className="pair">
        <label>
          Aliases
          <input
            name="aliases"
            placeholder="!insta, !ig"
            defaultValue={editor.chat?.aliases?.join(", ") || ""}
          />
        </label>
        <label>
          Jogo na Twitch
          <input
            name="game"
            placeholder="Todos os jogos"
            maxLength={120}
            defaultValue={editor.chat?.game || ""}
          />
        </label>
      </div>
      <label
        style={{ display: "flex", flexDirection: "row", alignItems: "center" }}
      >
        <input type="checkbox" name="auto" defaultChecked={editor.chat?.auto} />{" "}
        Zerar contador a cada live
      </label>
      <small>
        Preencha a mensagem principal para salvar a automação. O jogo deve
        corresponder à categoria da Twitch. Use $(count) para criar um contador.
      </small>
      <small>
        O intervalo vale para o chat inteiro. Cada uso aceito de $(count) soma
        1. Para evitar respostas duplas, desative o mesmo comando em outros
        bots.
      </small>
    </fieldset>
  );
}
export function BotPanel({ rows, user, send, msg, edit }) {
  const [cfg, set] = useState(null),
    [busy, wait] = useState(false);
  const owner = user.role === "Streamer";
  async function load() {
    try {
      set(await api("/api/bot"));
    } catch {
      set(false);
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, []);
  async function act(action, data = {}) {
    wait(true);
    try {
      if (action === "reconnect") {
        await api("/api/bot", "POST", { action: "disconnect" });
        action = "connect";
      }
      await api("/api/bot", "POST", { action, ...data });
      msg(
        action === "connect"
          ? "Aguarde a confirmação da Twitch e ative o bot."
          : "Configuração atualizada.",
      );
    } catch (e) {
      msg(e.message, true);
    } finally {
      await load();
      wait(false);
    }
  }
  const rules = rows.filter((x) => x.chat);
  if (!cfg)
    return (
      <section className="box">
        {cfg === false
          ? "Confira a conexão e o acesso à moderação."
          : "Carregando o bot…"}{" "}
        <button onClick={load}>Atualizar</button>
      </section>
    );
  const ready =
    cfg.channel && cfg.login && cfg.granted && cfg.status !== "revogado";
  const total = rules.filter((c) => c.state).length;
  return (
    <div className="robot">
      <section className="box">
        <div className="line">
          <h2>
            <Bot /> {cfg.login ? "@" + cfg.login : "Bot da Twitch"}
          </h2>
          <span className={"badge " + (cfg.enabled ? "live" : "")}>
            {cfg.enabled ? "Ativo" : "Pausado"}
          </span>
          <button
            className="ghost"
            aria-label="Atualizar conexão"
            onClick={load}
          >
            <RefreshCw />
          </button>
        </div>
        <p>
          {cfg.status} · {total}{" "}
          {total === 1 ? "resposta ativa" : "respostas ativas"} no catálogo
        </p>
        {cfg.report && <p>Último evento · {cfg.report}</p>}
        {!ready && (
          <p>
            {owner
              ? "Conclua as autorizações abaixo."
              : "O streamer precisa autorizar o canal e a conta do bot. Depois, você poderá controlar a conexão."}
          </p>
        )}
        {ready && !cfg.connected && (
          <p>
            Contas autorizadas. Conecte o chat e aguarde a confirmação da Twitch
            antes de ativar o bot.
          </p>
        )}
        {cfg.status === "verificando" && (
          <p>Aguardando confirmação da Twitch…</p>
        )}
        <div className="botButtons">
          {cfg.connected && (
            <button
              className="primary"
              disabled={
                busy || (!cfg.enabled && (!ready || cfg.status !== "conectado"))
              }
              onClick={() => act(cfg.enabled ? "pause" : "enable")}
            >
              <Power />
              {cfg.enabled ? "Pausar bot" : "Ativar bot"}
            </button>
          )}
          {!cfg.connected ? (
            <button
              className="primary"
              disabled={busy || !ready}
              onClick={() => act("connect")}
            >
              <Radio />
              Conectar
            </button>
          ) : (
            <>
              <button
                className="ghost"
                disabled={busy || !ready}
                onClick={() =>
                  confirm(
                    "Reconectar o chat? O bot ficará pausado até você ativá-lo novamente.",
                  ) && act("reconnect")
                }
              >
                <RefreshCw />
                Reconectar
              </button>
              <button
                className="ghost"
                disabled={busy}
                onClick={() =>
                  confirm("Pausar o bot e desconectar o chat?") &&
                  act("disconnect")
                }
              >
                Desconectar
              </button>
            </>
          )}
        </div>
      </section>
      {owner && (
        <section className="box">
          <h2>Conexão com a Twitch</h2>
          <div className="step">
            <b>1</b>
            <div>
              <strong>Autorize o canal</strong>
              <p>
                Entre com a conta Ivachuk e permita o uso do bot. Depois volte a
                esta aba.
              </p>
              <a className="ghost" href="/auth/login?channelbot=1">
                {cfg.channel ? "Autorizar novamente" : "Autorizar Ivachuk"}{" "}
                <ExternalLink />
              </a>
            </div>
          </div>
          <div className="step">
            <b>2</b>
            <div>
              <strong>Escolha a conta que responde</strong>
              <p>Use o login de uma conta Twitch separada que você controla.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  act("account", {
                    login: e.currentTarget.login.value.trim().replace(/^@/, ""),
                  });
                }}
              >
                <input
                  aria-label="Login do bot"
                  required
                  name="login"
                  placeholder="Login do bot"
                  defaultValue={cfg.login || ""}
                />
                <button
                  className="ghost"
                  disabled={busy || !cfg.channel || !!cfg.connected}
                >
                  Salvar conta
                </button>
              </form>
            </div>
          </div>
          <div className="step">
            <b>3</b>
            <div>
              <strong>
                {cfg.granted ? "Conta autorizada" : "Autorize a conta do bot"}
              </strong>
              <p>
                Cole o link em uma janela anônima e entre como{" "}
                {cfg.login || "a conta escolhida"}. Depois volte e atualize a
                conexão.
              </p>
              <button
                className="ghost"
                disabled={!cfg.login}
                onClick={async () => {
                  const url = location.origin + "/auth/login?sender=1";
                  try {
                    await navigator.clipboard.writeText(url);
                    msg("Link copiado.");
                  } catch {
                    prompt("Copie o link:", url);
                  }
                }}
              >
                <Copy />
                Copiar link de autorização
              </button>
            </div>
          </div>
          <p>
            Depois das autorizações, use os controles de conexão no topo desta
            aba.
          </p>
        </section>
      )}
      <section className="box">
        <h2>Respostas e contadores</h2>
        <p>
          Para adicionar uma resposta, abra Comandos e edite a mensagem
          automática. Os contadores pertencem a cada comando.
        </p>
        {rules.map((c) => (
          <div key={c.id} className="ruleRow">
            <div>
              <b>{c.name}</b> · {c.state ? "Ativo" : "Inativo"} ·{" "}
              {roles[c.chat.access]} · {c.chat.delay}s<p>{c.chat.reply}</p>
            </div>
            {c.chat.reply.includes("$(count)") && (
              <button
                className="ghost"
                onClick={() => {
                  const v = prompt(
                    "Novo valor do contador de " + c.name,
                    String(c.count),
                  );
                  if (v?.trim() && /^\d{1,9}$/.test(v.trim()))
                    send(
                      "bot",
                      { action: "reset", uid: c.uid, value: Number(v) },
                      "Contador atualizado.",
                    );
                }}
              >
                <RotateCcw />
                {c.count}
              </button>
            )}
            <button
              className="ghost"
              disabled={!user.rights.includes("commands")}
              onClick={() => edit({ ...c, method: "PATCH" })}
            >
              Editar
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
