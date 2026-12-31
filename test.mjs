import assert from "node:assert/strict";
import worker from "./worker.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
for (const name of [
  "0001",
  "0002",
  "0003",
  "0003",
  "0004",
  "0005",
  "0005",
  "0006",
  "0006",
  "0007",
  "0008",
  "0008",
  "0009",
  "0009",
  "0007",
])
  db.exec(readFileSync("migrations/" + name + ".sql", "utf8"));
const env = {
  TWITCH_CLIENT_ID: "test",
  TWITCH_CLIENT_SECRET: "test",
  DB: {
    prepare(query) {
      const st = db.prepare(query);
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        run: () => ({ meta: st.run(...args) }),
        first: () => st.get(...args),
        all: () => ({ results: st.all(...args) }),
      };
    },
    batch(queries) {
      db.exec("BEGIN");
      try {
        const rows = queries.map((x) => x.run());
        db.exec("COMMIT");
        return rows;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  },
};
let mod = false,
  login = "viewer";
const localFiles = (url) =>
  readFileSync("pages/" + url.split("/main/pages/")[1]);
globalThis.fetch = async (url) => {
  if (url.startsWith("https://raw.")) return new Response(localFiles(url));
  if (url.endsWith("/token"))
    return Response.json({ access_token: "token", expires_in: 3600 });
  if (url.endsWith("/validate"))
    return Response.json({
      login,
      user_id: "1",
      client_id: "test",
      scopes: ["user:read:moderated_channels", "moderator:read:followers"],
    });
  if (url.includes("/helix/users"))
    return Response.json({
      data: [
        {
          display_name: url.includes("login=") ? "Ivachuk" : login,
          profile_image_url: "",
        },
      ],
    });
  if (url.includes("/helix/streams"))
    return Response.json({
      data: [
        {
          game_id: "1",
          started_at: "2026-12-29T23:00:00Z",
          game_name: "Escape from Tarkov",
          viewer_count: 14,
          title: "Rumo ao Kappa • Missões em Tarkov com o chat",
        },
      ],
    });
  if (url.includes("channels/followers")) return Response.json({ total: 123 });
  if (url.includes("clips?")) return Response.json({ data: [] });
  assert.match(url, /helix\/moderation\/channels/);
  return Response.json(
    url.includes("after=next")
      ? { data: mod ? [{ broadcaster_login: "ivachuk" }] : [] }
      : { data: [], pagination: { cursor: "next" } },
  );
};
import { createServer } from "node:http";
const origin = "https://ivacomandos.kasdlnfd.workers.dev";
let cookie = "";
async function call(path, method = "GET", body = {}, status = 200) {
  const r = await worker.fetch(
    new Request(origin + path, {
      method,
      headers: { origin, cookie, "X-Painel": "1" },
      body: method === "GET" ? null : JSON.stringify(body),
    }),
    env,
  );
  if (r.status !== status)
    throw Error(
      path + " HTTP " + r.status + " " + (await r.text()).slice(0, 220),
    );
  return r.status === 303 ? r : r.json();
}
const list = () => call("/api/commands"),
  write = (b, m = "POST", s = m === "POST" ? 201 : 200) =>
    call("/api/commands", m, b, s);
const a = await list();
assert.equal(a.length, 55);
assert.equal((await call("/api/channel")).followers, 123);
await write({}, "POST", 401);
await call("/api/access", "GET", {}, 401);
const auth = await call("/auth/login", "GET", {}, 303);
cookie = auth.headers.get("set-cookie").split(";")[0];
const state = new URL(auth.headers.get("location")).searchParams.get("state");
const cb = await call("/auth/callback?code=x&state=" + state, "GET", {}, 303);
cookie = cb.headers.getSetCookie()[1].split(";")[0];
assert.equal((await call("/api/me")).user.role, "Visitante");
await write({}, "POST", 403);
await call("/api/history", "GET", {}, 403);
await call("/api/access", "GET", {}, 403);
await call("/api/ideas", "POST", { name: "!novo", detail: "oi" });
await call("/api/vote", "POST", { id: 1, on: true });
await call("/api/vote", "POST", { id: 1, on: true }, 409);
await call("/api/star", "POST", { on: true, uid: a[0].uid });
await call("/api/count", "POST", { uid: a[0].uid });
await call("/api/count", "POST", {});
const data = await call("/api/data");
assert.equal(data.ideas[0].score, 1);
assert.equal(data.stars.length, 1);
assert.equal(data.rows[0].copies, 1);
mod = true;
const signed = db
  .prepare("SELECT signed_at FROM account_access")
  .get().signed_at;
assert.ok(signed);
assert.deepEqual((await call("/api/access")).items, [
  { login: "viewer", lastLogin: signed, online: 1 },
]);
db.exec("UPDATE site_presence SET seen_at=0");
assert.equal((await call("/api/access")).items[0].online, 0);
await call("/api/presence", "POST");
assert.deepEqual((await call("/api/access?q=%40VIEW")).items, [
  { login: "viewer", lastLogin: signed, online: 1 },
]);
assert.equal((await call("/api/access?q=nobody")).items.length, 0);
mod = false;
await call("/api/access", "GET", {}, 403);
mod = true;
console.log(
  "OK • lista privada, presença, busca, último login e remoção de cargo",
);
await call("/api/theme", "POST", {}, 403);
const b = { name: "!novo", category: "Música", idea: 1 };
await write(b);
await write(b, "POST", 409);
assert.equal((await call("/api/data")).ideas.length, 0);
await write(
  { previous: b.name, name: "!músicanova", category: b.category },
  "PATCH",
);
let history = () => call("/api/history");
let last = async () => (await history()).items[0].revision;
await write({ undo: await last() }, "PATCH");
await write({ name: b.name }, "DELETE");
assert.equal((await history()).trash.length, 1);
await write({ undo: await last() }, "PATCH");
assert.equal((await list()).length, 56);
await write(
  {
    items: [
      { ...a[1], state: 0 },
      { ...a[2], state: 0 },
    ],
  },
  "PATCH",
);
assert.equal((await list()).length, 54);
await write({ items: a.slice(1, 3) }, "PATCH", 409);
assert.equal((await history()).items.length, 7);
await call("/api/tag", "POST", { label: "Teste", color: "#ff0000", icon: 3 });
const tag = (await call("/api/data")).tags.at(-1);
await call("/api/tag", "DELETE", { id: tag.id });
assert.equal((await call("/api/profile")).items.length, 7);
mod = false;
await write(b, "DELETE", 403);
login = "ivachuk";
await call("/api/theme", "POST", { color: "#ef2222" });
await call("/auth/logout", "POST");
assert.equal(
  db
    .prepare(
      "SELECT count(*) n FROM site_presence JOIN sessions ON sessions.id=sid",
    )
    .get().n,
  0,
);
assert.equal(
  db.prepare("SELECT signed_at FROM account_access").get().signed_at,
  signed,
);
await write(b, "DELETE", 401);
console.log(
  "OK • D1, autenticação, cargos, votos, favoritos, histórico, edição, lote, restauração, categorias, tema e métricas",
);
const login3 = await call("/auth/login?followers=1", "GET", {}, 303);
assert.ok(
  new URL(login3.headers.get("Location")).searchParams
    .get("scope")
    .includes("moderator:read:followers"),
);
cookie = login3.headers.get("set-cookie").split(";")[0];
const cb3 = await call(
  "/auth/callback?code=1&state=" +
    new URL(login3.headers.get("Location")).searchParams.get("state"),
  "GET",
  {},
  303,
);
cookie = cb3.headers.getSetCookie()[1].split(";")[0];
await call("/api/me");
assert.equal(
  db.prepare("SELECT body FROM design WHERE id=2").get().body,
  "123",
);
const batch = Array.from({ length: 40 }, (_, i) => ({
  name: "!extra" + i,
  category: "Música",
  description: "Teste " + i,
}));
assert.equal((await write({ items: batch })).changed, 40);
assert.equal((await write({ items: batch })).skipped, 40);
const bulk = (await list()).filter((x) => x.name.startsWith("!extra"));
assert.equal((await write({ items: bulk }, "DELETE")).changed, 40);
assert.equal((await history()).trash.length, 40);
assert.equal((await history()).more, true);
db.exec(readFileSync("migrations/0003.sql", "utf8"));
assert.equal((await history()).trash.length, 40);
const rawFetch = globalThis.fetch;
globalThis.fetch = async (url, opt) =>
  url.includes("validate")
    ? rawFetch(url, opt)
    : url.includes("helix")
      ? rawFetch(url, opt)
      : new Response(localFiles(url));
for (const path of ["/", "/dashboard", "/dashboard/", "/inexistente"]) {
  const r = await worker.fetch(new Request(origin + path), env);
  assert.equal(r.status, path === "/inexistente" ? 404 : 200);
  const html = await r.text();
  assert.ok(html.includes("scrollRestoration"));
  for (const [, file] of html.matchAll(
    /(?:href|src)="(\/_next\/static\/[^"]+|\/icon.svg)"/g,
  )) {
    const asset = await worker.fetch(new Request(origin + file), env);
    assert.equal(asset.status, 200, file);
    assert.deepEqual(
      Buffer.from(await asset.arrayBuffer()),
      readFileSync("pages" + file.split("?")[0]),
    );
  }
}
console.log(
  "OK • seguidores opcionais, importação repetida, lote de 40, paginação, migração repetida, 404 e assets do build",
);

import { createHmac } from "node:crypto";
let sent = [],
  botUser = false,
  secret;
const subscription = {
  id: "evt",
  type: "channel.chat.message",
  status: "enabled",
  condition: { broadcaster_user_id: "1", user_id: "2" },
};
globalThis.fetch = async (url, opts) => {
  if (url.endsWith("/validate"))
    return Response.json({
      client_id: "test",
      login: botUser ? "chatbot" : login,
      user_id: botUser ? "2" : login === "ivachuk" ? "1" : "99",
      scopes: [
        "channel:bot",
        "user:read:chat",
        "user:write:chat",
        "user:bot",
        "user:read:moderated_channels",
      ],
    });
  if (url.includes("/users?login=chatbot"))
    return Response.json({ data: [{ login: "chatbot", id: "2" }] });
  if (url.includes("/eventsub/subscriptions")) {
    if (opts.method === "POST") {
      assert.deepEqual(JSON.parse(opts.body).condition, subscription.condition);
      secret = JSON.parse(opts.body).transport.secret;
    }
    return Response.json({ data: [subscription] });
  }
  if (url.endsWith("/chat/messages")) {
    sent.push(JSON.parse(opts.body));
    return Response.json({ data: [{ is_sent: true }] });
  }
  return rawFetch(url, opts);
};
const action = (action, fields = {}, s = 200) =>
  call("/api/bot", "POST", { action, ...fields }, s);
async function connect(part) {
  const r = await call("/auth/login?" + part + "=1", "GET", {}, 303);
  const state = new URL(r.headers.get("location")).searchParams.get("state");
  cookie = r.headers.get("set-cookie").split(";")[0];
  return worker.fetch(
    new Request(origin + "/auth/callback?state=" + state + "&code=mock", {
      headers: { cookie },
    }),
    env,
  );
}
login = "moderador";
mod = true;
assert.equal((await connect("channelbot")).status, 403);
cookie = cb3.headers.getSetCookie()[1].split(";")[0];
await action("connect", {}, 400);
await action("account", { login: "chatbot" }, 403);
login = "ivachuk";
const resp = await connect("channelbot");
assert.equal(resp.status, 303);
const adminCookie = resp.headers.getSetCookie()[1].split(";")[0];
cookie = adminCookie;
await action("account", { login: "chatbot" });
assert.equal((await connect("sender")).status, 403);
botUser = true;
assert.equal((await connect("sender")).status, 200);
botUser = false;
cookie = adminCookie;
await action("connect");
const notify = async (
  id,
  who = "moderator",
  type = "notification",
  key = secret,
  text = "!mortes @João",
) => {
  const stamp = new Date().toISOString();
  const body = JSON.stringify({
    subscription,
    event: {
      message_id: id,
      broadcaster_user_id: "1",
      chatter_user_id: "3",
      chatter_user_name: "Maria",
      badges: [{ set_id: who }],
      message: { text },
    },
    challenge: "test",
  });
  const h = new Headers();
  for (const [k, v] of Object.entries({
    Id: id,
    Timestamp: stamp,
    Type: type,
    Signature:
      "sha256=" +
      createHmac("sha256", key)
        .update(id + stamp + body)
        .digest("hex"),
  }))
    h.set("Twitch-Eventsub-Message-" + k, v);
  return worker.fetch(
    new Request(origin + "/api/eventsub", { method: "POST", body, headers: h }),
    env,
  );
};
assert.equal((await notify("0", "", "notification", "wrong")).status, 403);
assert.equal(
  await (await notify("a", "", "webhook_callback_verification")).text(),
  "test",
);
const chat = {
  reply: "$(channel) morreu $(count) vezes! $(user) $(target) $(game)",
  delay: 0,
  access: "mod",
};
await write({ name: "!mortes", chat }, "PATCH");
await notify("inactive");
assert.equal(sent.length, 0);
login = "moderador";
mod = true;
await action("account", { login: "troca" }, 403);
await action("enable");
await action("pause");
await action("disconnect");
await action("connect", { broadcaster: "99", sender: "99" });
await notify("b", "", "webhook_callback_verification");
assert.equal((await call("/api/bot")).enabled, 0);
await action("enable");
assert.equal((await call("/api/bot")).enabled, 1);
mod = false;
for (const k of [
  "pause",
  "enable",
  "connect",
  "disconnect",
  "account",
  "reset",
])
  await action(k, {}, 403);
await call("/api/bot", "GET", {}, 403);
mod = true;
await action("pause");
console.log(
  "OK • moderação controla bot autorizado, sem trocar contas ou canal. Visitantes bloqueados.",
);
login = "ivachuk";
await action("enable");
await notify("viewer", "");
assert.equal(sent.length, 0);
await notify("1");
await notify("1");
assert.equal(sent.length, 1);
assert.equal(
  sent[0].message,
  "ivachuk morreu 1 vezes! Maria João Escape from Tarkov",
);
const row = (await call("/api/data?admin=1")).rows.find(
  (x) => x.name === "!mortes",
);
await action("reset", { uid: row.uid, value: 8 });
await write({ name: "!mortes", chat: { ...chat, delay: 60 } }, "PATCH");
db.exec("UPDATE bot_hits SET stamp=stamp-65000");
await notify("2");
await notify("3");
assert.equal(sent.length, 2);
assert.match(sent[1].message, /morreu 9 vezes/);
const hub = (action, extra = {}, status = 200) =>
  call("/api/central", "POST", { action, ...extra }, status);
login = "moderador";
mod = true;
await call("/api/central?backup=1", "GET", {}, 403);
await hub("restore", {}, 403);
await hub("timer", { body: "Teste", minutes: 2 });
await hub("open", { word: "!mortes", title: "Exemplo" });
await notify("entry1");
await notify("entry2");
assert.equal((await call("/api/central")).draw.total, 1);
await hub("draw", { id: 1 });
assert.equal((await call("/api/central")).draw.winner, "Maria");
await hub("draw", { id: 1 }, 400);
const extended = {
  ...chat,
  aliases: ["!dead"],
  game: "Escape from Tarkov",
  choices: ["Mortes $(count)"],
  auto: true,
};
await write({ name: "!mortes", chat: extended }, "PATCH");
await write({ name: "!dead", category: "Interação" }, "POST", 409);
let before = sent.length;
await notify("alias", "moderator", "notification", secret, "!dead");
assert.equal(sent.length, before + 1);
assert.equal(
  (await call("/api/central")).counters.find((x) => x.name === "!mortes").n,
  1,
);
await write(
  { name: "!mortes", chat: { ...extended, game: "Minecraft" } },
  "PATCH",
);
await notify("wrongGame");
assert.equal(sent.length, before + 1);
await worker.scheduled({}, env);
await worker.scheduled({}, env);
assert.equal(sent.length, before + 2);
assert.equal(sent.at(-1).message, "Teste");
const dashboard = await call("/api/central?start=1");
assert.ok(
  dashboard.total > 0 && dashboard.stats[0].length && dashboard.events.length,
);
await hub("toggle", { id: 1 });
login = "ivachuk";
const backup = await call("/api/central?backup=1");
assert.ok(!JSON.stringify(backup).includes(secret));
await hub("remove", { id: 1 });
await write({ name: "!mortes", chat: null }, "PATCH");
await hub("restore", { data: backup });
assert.equal((await call("/api/central")).timers[0].enabled, 0);
assert.equal(
  (await call("/api/data?admin=1")).rows.find((x) => x.name === "!mortes").chat
    .aliases[0],
  "!dead",
);
console.log(
  "OK • aliases, jogos, sorteio, contador por live, cron, estatísticas, eventos, backup",
);

await action("pause");
await notify("4");
await action("disconnect");
assert.equal((await call("/api/bot")).connected, false);
console.log(
  "OK • EventSub simulado, OAuth duplo, assinatura, controle de acesso, duplicatas, variáveis, contador, intervalo e pausa",
);

login = "moderador";
mod = true;
await action("connect");
await notify("revoke", "", "revocation");
await action("enable", {}, 400);
await action("disconnect");
await action("connect", {}, 400);
console.log("OK • revogação exige nova autorização");
const post5 = (action, values = {}, s = 200) =>
  call("/api/five", "POST", { action, ...values }, s);
const get5 = (tab, s = 200) => call("/api/five?tab=" + tab, "GET", {}, s);
const base5 = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (url.includes("users?login=moderador"))
    return Response.json({ data: [{ id: "99", login: "moderador" }] });
  if (url.includes("schedule?"))
    return Response.json({
      data: {
        segments: [
          {
            title: "Live",
            start_time: new Date(Date.now() + 500000).toISOString(),
          },
        ],
      },
    });
  return base5(url, opts);
};
await get5("team", 403);
await get5("obs", 403);
login = "ivachuk";
assert.equal((await call("/api/agenda")).length, 1);
assert.equal((await call("/api/clips?days=30")).length, 0);
await post5("team", { login: "moderador", title: "Loja", rights: ["shop"] });
assert.equal((await get5("team")).length, 1);
const key5 = (await get5("obs")).key;
const overlay = async (key) =>
  worker.fetch(
    new Request(origin + "/api/obs", { headers: { "X-Overlay": key } }),
    env,
  );
await post5("alert", { title: "Olá!" });
assert.equal((await (await overlay(key5)).json()).message, "Olá!");
await post5("rotate");
assert.equal((await overlay(key5)).status, 403);
login = "moderador";
assert.equal((await call("/api/me")).user.badge, "Loja");
await write({ name: "!oi", category: "Interação" }, "POST", 403);
for (const path of ["/api/central", "/api/bot", "/api/access"])
  await call(path, "GET", {}, 403);
await post5("team", { login: "moderador", title: "ops", rights: ["bot"] }, 403);
await post5("reward", { title: "Escolher desafio", cost: 1 });
await post5("profile", { bio: "oi", color: "#ff3344", visible: true });
const order = { id: 1, cost: 1, request: crypto.randomUUID() };
await post5("redeem", order, 409);
db.exec("UPDATE profiles5 SET earned=2,balance=2 WHERE uid='99'");
await post5("redeem", order);
await post5("redeem", order, 409);
assert.equal((await get5("store")).self.balance, 1);
await post5("settle", { id: 1, status: "Cancelado" });
await post5("settle", { id: 1, status: "Cancelado" }, 409);
assert.equal((await get5("store")).self.balance, 2);
await post5("profile", { color: "#ff3355", visible: false });
assert.ok(!(await get5("ranking")).some((x) => x.login === "moderador"));
mod = false;
await get5("manage", 403);
login = "ivachuk";
assert.equal(
  db.prepare("SELECT earned FROM profiles5 WHERE uid='3'").get().earned,
  1,
);
const lives = (await get5("history")).lives;
assert.ok(lives.length > 0);
assert.ok(
  (await get5("history&start=" + encodeURIComponent(lives[0].start))).stats
    .length,
);
for (const file of [
  "obs.html",
  "sw.js",
  "manifest.webmanifest",
  "app192.png",
  "app512.png",
]) {
  const r = await worker.fetch(new Request(origin + "/" + file), env);
  assert.equal(r.status, 200, file);
  assert.deepEqual(
    Buffer.from(await r.arrayBuffer()),
    readFileSync("pages/" + file),
  );
}
console.log(
  "OK 5.0 • agenda, clipes, OBS, autorização, pontos, privacidade, saldo, duplicatas, estorno, histórico e PWA",
);
const get6 = (v, s = 200) => call("/api/six?view=" + v, "GET", {}, s);
const post6 = (action, more = {}, s = 200) =>
  call("/api/six", "POST", { action, ...more }, s);
const saved = globalThis.fetch;
let testScopes = false,
  fails = false;
const captured = [];
globalThis.fetch = async (url, opts) => {
  if (url.endsWith("/validate") && testScopes)
    return Response.json({
      client_id: "test",
      user_id: "1",
      login: "ivachuk",
      scopes: [
        "moderator:manage:banned_users",
        "moderator:manage:chat_messages",
        "moderator:manage:shield_mode",
        "user:read:moderated_channels",
        "moderator:read:followers",
        "bits:read",
        "channel:read:subscriptions",
      ],
    });
  if (url.endsWith("/token"))
    return Response.json({
      access_token: "test6",
      refresh_token: "refresh",
      expires_in: 3600,
    });
  if (url.endsWith("users?login=ivachuk"))
    return Response.json({ data: [{ login: "ivachuk", id: "1" }] });
  if (url.endsWith("users?login=maria"))
    return Response.json({ data: [{ login: "maria", id: "3" }] });
  if (url.includes("/helix/moderation/") && !url.includes("/channels?")) {
    captured.push({ url, opts });
    return new Response(null, { status: fails ? 400 : 204 });
  }
  if (url.includes("eventsub/subscriptions") && opts.method === "POST") {
    let h = JSON.parse(opts.body);
    assert.equal(h.version, "2");
    return Response.json({ data: [{ id: "follow1" }] });
  }
  return saved(url, opts);
};
login = "moderador";
mod = true;
for (const v of ["config", "sessions", "mod"]) await get6(v, 403);
await post6("config", {}, 403);
login = "ivachuk";
await post6("shield", {}, 403);
const visit = async (part) => {
  const start = await call("/auth/login?" + part + "=1", "GET", {}, 303);
  const q = new URL(start.headers.get("location")).searchParams;
  assert.ok(q.get("scope").includes("moderator:manage:chat_messages"));
  cookie = start.headers.get("set-cookie").split(";")[0];
  const end = await call(
    "/auth/callback?code=x&state=" + q.get("state"),
    "GET",
    {},
    303,
  );
  cookie = end.headers.getSetCookie()[1].split(";")[0];
};
testScopes = true;
await visit("studio");
assert.equal((await get6("config")).services[0].service, "twitch");
assert.ok((await get6("sessions")).some((x) => x.current && !x.sid));
db.prepare("INSERT INTO sessions VALUES('other','other',?)").run(
  Date.now() + 60000,
);
const other = (await get6("sessions")).find((x) => !x.current);
await post6("revoke", { id: other.id });
assert.ok(!(await get6("sessions")).some((x) => x.id === other.id));
await post6("goals", {
  goals: [{ name: "Vitórias", target: 5, value: 2, type: "manual" }],
});
assert.equal((await get6("live")).goals[0].value, 2);
const counter = (await call("/api/central")).counters.find(
  (x) => x.name === "!mortes",
);
await post6("adjust", { uid: counter.uid, delta: 1 });
assert.equal(
  (await call("/api/central")).counters.find((x) => x.uid === counter.uid).n,
  counter.n + 1,
);
assert.ok(
  (await get6("changes&uid=" + encodeURIComponent(counter.uid))).length > 1,
);
assert.ok((await get6("stats&days=90")).heat.length);
await post6("shield");
assert.equal((await get6("mod")).shield, 1);
await post6("normal");
await post6("timeout", { login: "maria", reason: "Teste", duration: 30 });
await post6("ban", { login: "maria", reason: "Teste" });
fails = true;
await post6("unban", { login: "maria", reason: "Teste" }, 400);
fails = false;
assert.equal((await get6("mod")).actions[0].status, "Falhou");
await post6("unban", { login: "maria", reason: "Teste" });
db.prepare(
  "UPDATE robot SET enabled=1,secret=?,sub='evt',broadcaster='1',sender='2'",
).run(secret);
db.prepare("UPDATE lives5 SET seen=?,ended=NULL").run(Date.now());
await post6("config", {
  settings: {
    filter: true,
    monitor: true,
    response: "delete",
    repeat: true,
    length: 80,
    seconds: 30,
    terms: "bloqueado",
    welcome: "Olá $(user)",
    follow: "Obrigado $(user)",
  },
});
for (const id of ["c1", "c2", "c3", "c3"])
  await notify(id, "", "notification", secret, "teste");
assert.equal((await get6("mod")).messages.length, 2);
assert.equal(sent.filter((x) => x.message === "Olá Maria").length, 1);
await post6("delete", { message: "c1", reason: "teste" });
assert.ok(captured.at(-1).url.endsWith("&message_id=c1"));
await notify("c4", "", "notification", secret, "bloqueado");
assert.equal((await get6("mod")).messages.length, 1);
await post6("hook", { kind: "follow" });
const hook = db.prepare("SELECT * FROM hooks6 WHERE kind='follow'").get();
const evt = async (type) => {
  const stamp = new Date().toISOString(),
    id = "f1";
  const body = JSON.stringify({
    subscription: {
      id: hook.sub,
      type: "channel.follow",
      condition: { broadcaster_user_id: "1" },
    },
    challenge: "ok",
    event: { user_name: "Ana" },
  });
  const headers = {};
  for (const [k, v] of Object.entries({
    Id: id,
    Timestamp: stamp,
    Type: type,
    Signature:
      "sha256=" +
      createHmac("sha256", hook.secret)
        .update(id + stamp + body)
        .digest("hex"),
  }))
    headers["Twitch-Eventsub-Message-" + k] = v;
  return worker.fetch(
    new Request(origin + "/api/events6/follow", {
      method: "POST",
      body,
      headers,
    }),
    env,
  );
};
assert.equal(await (await evt("webhook_callback_verification")).text(), "ok");
await evt("notification");
await evt("notification");
assert.equal(sent.filter((x) => x.message === "Obrigado Ana").length, 1);
await post6("hook", { kind: "follow", remove: true });
await post6("unlink", { service: "twitch" });
assert.ok(!(await get6("config")).settings.filter);
console.log(
  "OK 6.0 • permissões, OAuth, eventos assinados, filtro, moderação, sessões, metas, contadores, estatísticas simuladas",
);
const hhmm6 = (plus) =>
  new Date(Date.now() - 14400000 + plus * 60000).toISOString().slice(11, 16);
const windowRule = {
  reply: "Janela aberta",
  access: "all",
  delay: 0,
  from: hhmm6(10),
  until: hhmm6(20),
};
await write({ name: "!janela", category: "Música", chat: windowRule });
await notify("closed", "", "notification", secret, "!janela");
assert.ok(!sent.some((x) => x.message === "Janela aberta"));
await write(
  {
    name: "!janela",
    category: "Música",
    chat: { ...windowRule, from: hhmm6(-10) },
  },
  "PATCH",
);
await notify("opened", "", "notification", secret, "!janela");
assert.ok(sent.some((x) => x.message === "Janela aberta"));
console.log("OK 6.0 • janelas de horário");
const start7 = new Date(Date.now() - 100000).toISOString();
db.prepare("UPDATE lives5 SET ended=? WHERE ended IS NULL").run(Date.now());
db.prepare("INSERT INTO lives5 VALUES(?,?,?,?,?,NULL)").run(
  start7,
  "Live",
  "Game",
  Date.now(),
  23,
);
const fields7 = {
  start: start7,
  request: "1234567890abcdef",
  back: 30,
  label: "Primeira vitória",
};
await post6("mark", fields7);
await post6("mark", fields7, 409);
const path7 = "markers&start=" + encodeURIComponent(start7);
const marks = await get6(path7);
assert.equal(marks.length, 1);
assert.equal(marks[0].label, fields7.label);
assert.ok(marks[0].seconds >= 70 && marks[0].seconds <= 75);
await get6("music", 403);
await post6("unlink", { service: "spotify" }, 400);
testScopes = false;
login = "viewer";
mod = false;
await get6(path7, 403);
await post6("mark", fields7, 403);
login = "ivachuk";
testScopes = true;
await post6("unmark", { id: marks[0].id });
assert.equal((await get6(path7)).length, 0);
db.exec("UPDATE lives5 SET ended=seen");
await post6("mark", { ...fields7, request: "1234567890abcdef1" }, 409);
db.exec("INSERT OR REPLACE INTO grant6(service) VALUES('spotify'),('twitch')");
db.exec(readFileSync("migrations/0009.sql", "utf8"));
assert.deepEqual(
  db
    .prepare("SELECT service FROM grant6")
    .all()
    .map((x) => x.service),
  ["twitch"],
);
await write({
  name: "!legado",
  category: "Música",
  chat: { reply: "Tocando $(song)", access: "all", delay: 0 },
});
const before7 = sent.length;
await notify("old7", "", "notification", secret, "!legado");
assert.equal(sent.length, before7);
console.log(
  "OK 7.0 • marcadores, duplicatas, permissões, limpeza seletiva e comandos antigos",
);
