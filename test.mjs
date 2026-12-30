import assert from "node:assert/strict";
import worker from "./worker.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
for (const name of ["0001", "0002", "0003", "0003"])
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
const auth = await call("/auth/login", "GET", {}, 303);
cookie = auth.headers.get("set-cookie").split(";")[0];
const state = new URL(auth.headers.get("location")).searchParams.get("state");
const cb = await call("/auth/callback?code=x&state=" + state, "GET", {}, 303);
cookie = cb.headers.getSetCookie()[1].split(";")[0];
assert.equal((await call("/api/me")).user.role, "Visitante");
await write({}, "POST", 403);
await call("/api/history", "GET", {}, 403);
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
