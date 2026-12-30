import worker from "./worker.js";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("migrations/0001.sql", "utf8"));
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
    batch: (queries) => queries.map((x) => x.run()),
  },
};
let mod = false,
  login = "viewer";
globalThis.fetch = async (url) => {
  if (url.endsWith("/token"))
    return Response.json({ access_token: "token", expires_in: 3600 });
  if (url.endsWith("/validate"))
    return Response.json({
      login,
      user_id: "1",
      client_id: "test",
      scopes: ["user:read:moderated_channels"],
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
assert.equal(
  (await call("/auth/callback?code=x&state=bad")).headers.get("location"),
  "/dashboard?erro=login",
);
const cb = await call("/auth/callback?code=x&state=" + state);
cookie = cb.headers.getSetCookie()[1].split(";")[0];
assert.equal((await write()).status, 403);
mod = true;
assert.equal((await write("POST", "!x", "https://evil.example")).status, 403);
assert.equal((await write("POST", "!<script>")).status, 400);
assert.equal((await write()).status, 201);
assert.equal((await write()).status, 409);
assert.ok((await list()).some((c) => c.name === "!teste"));
mod = false;
assert.equal((await write("DELETE")).status, 403);
login = "ivachuk";
assert.equal((await write("DELETE")).status, 200);
assert.equal((await list()).length, 55);
await call("/auth/logout", "POST");
assert.equal((await write()).status, 401);
console.log("OK: OAuth simulado, permissões, paginação, comandos e logout");
