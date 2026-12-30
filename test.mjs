import assert from "node:assert/strict";
import worker from "./worker.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
for (const name of ["0001", "0002", "0002"])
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
      scopes: ["user:read:moderated_channels"],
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
      data: [{ game_name: "VALORANT", viewer_count: 2150, title: "Ao vivo" }],
    });
  assert.match(url, /helix\/moderation\/channels/);
  return Response.json(
    url.includes("after=next")
      ? { data: mod ? [{ broadcaster_login: "ivachuk" }] : [] }
      : { data: [], pagination: { cursor: "next" } },
  );
};
let cookie = "";
const origin = "https://example.org";
const call = (path, method = "GET", body, source = origin) =>
  worker.fetch(
    new Request(origin + path, {
      method,
      headers: { cookie, origin: source, "X-Painel": "1" },
      body: JSON.stringify(body),
    }),
    env,
  );
const write = (method = "POST", name = "!Teste", source) =>
  call("/api/commands", method, { name, category: "Música" }, source);
const list = async () => await (await call("/api/commands")).json();
assert.equal((await list()).length, 55);
assert.equal((await write()).status, 401);
const auth = await call("/auth/login");
cookie = auth.headers.get("set-cookie").split(";")[0];
const state = new URL(auth.headers.get("location")).searchParams.get("state");
assert.equal((await call("/auth/callback?code=x&state=bad")).status, 400);
const cb = await call("/auth/callback?code=x&state=" + state);
cookie = cb.headers.getSetCookie()[1].split(";")[0];
assert.equal((await write()).status, 403);
assert.equal((await call("/api/history")).status, 403);
assert.equal((await (await call("/api/channel")).json()).viewers, 2150);
mod = true;
assert.equal((await write("POST", "!x", "https://evil.example")).status, 403);
assert.equal((await write("POST", "!<script>")).status, 400);
assert.equal((await write()).status, 201);
assert.equal((await write()).status, 409);
assert.ok((await list()).some((c) => c.name === "!teste"));
const edit = (previous, name, category, previousCategory) =>
  call("/api/commands", "PATCH", {
    previous,
    name,
    category,
    previousCategory,
  });
assert.equal((await edit("!teste", "!discord", "Interação")).status, 409);
assert.equal(
  (await edit("!teste", "!teste2", "Interação", "Música")).status,
  200,
);
assert.equal(
  (await edit("!teste2", "!teste", "Música", "Interação")).status,
  200,
);
assert.equal(
  (await edit("!solicitarmúsica", "!solicitarmúsica", "Interação")).status,
  200,
);
assert.equal(
  (await edit("!solicitarmúsica", "!solicitarmúsica", "Música", "Música"))
    .status,
  409,
);
mod = false;
assert.equal((await write("DELETE")).status, 403);
login = "ivachuk";
assert.equal((await write("DELETE")).status, 200);
assert.equal((await list()).length, 55);
const log = await (await call("/api/history")).json();
assert.equal(log.items.length, 5);
assert.equal(log.items[0].actor, "ivachuk");
assert.equal(log.items[1].old_category, "Música");
assert.deepEqual(log.stats, { added: 1, removed: 1 });
assert.equal(
  (await (await call("/api/history?before=3")).json()).items.length,
  2,
);
await call("/auth/logout", "POST");
assert.equal((await write()).status, 401);
console.log("OK: OAuth simulado, permissões, paginação, comandos e logout");
const root = "https://raw.githubusercontent.com/jetee01/site-ivachuk/main/";
let calls = 0;
globalThis.fetch = async (url, options) => {
  calls++;
  assert.ok(url.startsWith(root + "pages/"));
  assert.ok(!url.includes("?"));
  assert.ok(!options.headers);
  const bytes = readFileSync(url.slice(root.length));
  return new Response(options.method === "HEAD" ? null : bytes, {
    headers: {
      "content-security-policy": "default-src 'none'",
      "content-type": "text/plain",
    },
  });
};
for (const [route, file] of [
  ["/", "index"],
  ["/dashboard?erro=login", "dashboard"],
  ["/dashboard/", "dashboard"],
]) {
  const r = await call(route);
  assert.equal(r.status, 200);
  assert.ok(!r.headers.has("content-security-policy"));
  const html = await r.text();
  assert.ok(html.includes("scrollRestoration"));
  for (const [, path] of html.matchAll(
    /(?:href|src)="(\/_next\/static\/[^"]+|\/icon.svg)"/g,
  )) {
    const asset = await call(path);
    assert.equal(asset.status, 200, path);
    assert.deepEqual(
      Buffer.from(await asset.arrayBuffer()),
      readFileSync("pages" + path.split("?")[0]),
    );
  }
}
assert.equal((await call("/dashboard", "HEAD")).body, null);
const before = calls;
assert.equal((await call("/worker.js")).status, 404);
assert.equal((await call("/dashboard", "POST")).status, 405);
assert.equal((await list()).length, 55);
assert.equal((await call("/auth/login")).status, 303);
assert.equal(before, calls);
console.log(
  "OK: site, dashboard, recursos, rotas privadas e GitHub simulado",
  calls,
);
