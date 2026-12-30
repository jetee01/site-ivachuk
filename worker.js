import groups from "./next-app/app/categories.json" with { type: "json" };

const channel = "ivachuk";
const scope = "user:read:moderated_channels";
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (data, status = 200) => Response.json(data, { status, headers });
const error = (message, status) => json({ error: message }, status);
const cookie = (key, value, ttl) =>
  "__Host-" +
  key +
  "=" +
  value +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  ttl;

function redirect(location, ...cookies) {
  const h = new Headers({ ...headers, location });
  for (const c of cookies) h.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers: h });
}

async function identity(token, client) {
  const res = await fetch("https://id.twitch.tv/oauth2/validate", {
    headers: { Authorization: "OAuth " + token },
  });
  if (res.status === 401) return null;
  if (!res.ok) throw Error();
  const user = await res.json();
  if (user.client_id !== client || !user.user_id || !user.login) return null;
  const login = user.login;
  if (login === channel) return { login, role: "Streamer" };
  if (!user.scopes?.includes(scope)) return { login, role: "Visitante" };
  const params = new URLSearchParams({ user_id: user.user_id, first: "100" });
  for (let page = 0; page < 30; page++) {
    const response = await fetch(
      "https://api.twitch.tv/helix/moderation/channels?" + params,
      {
        headers: { "Client-Id": client, Authorization: "Bearer " + token },
      },
    );
    if (!response.ok) throw Error();
    const { data, pagination } = await response.json();
    if (data.some((c) => c.broadcaster_login === channel))
      return { login, role: "Moderador" };
    if (!pagination?.cursor) return { login, role: "Visitante" };
    params.set("after", pagination.cursor);
  }
  throw Error();
}

async function route(req, env) {
  const { pathname: path, origin, searchParams: q } = new URL(req.url);
  if (!path.startsWith("/auth/") && !path.startsWith("/api/"))
    return env.ASSETS.fetch(req);
  const method = req.method;
  const sql = (query, ...args) =>
    args.length ? env.DB.prepare(query).bind(...args) : env.DB.prepare(query);
  const read = (key) =>
    (req.headers.get("Cookie") || "")
      .split(/;\s*/)
      .find((x) => x.startsWith("__Host-" + key + "="))
      ?.split("=")[1];
  const sid = read("sid") || "";
  if (
    method !== "GET" &&
    (req.headers.get("Origin") !== origin ||
      req.headers.get("X-Painel") !== "1")
  )
    return error("Origem inválida.", 403);
  if (path === "/api/commands" && method === "GET")
    return json(
      (
        await sql(
          "SELECT name,category,'Everyone' AS permission FROM commands ORDER BY name",
        ).all()
      ).results,
    );
  if (path === "/auth/logout" && method === "POST") {
    await sql("DELETE FROM sessions WHERE id=?", sid).run();
    const res = json({ ok: true });
    res.headers.append("Set-Cookie", cookie("sid", "", 0));
    return res;
  }
  const client = env.TWITCH_CLIENT_ID;
  const redirect_uri = origin + "/auth/callback";
  if (path === "/auth/login" && method === "GET") {
    if (!client || !env.TWITCH_CLIENT_SECRET)
      return redirect("/dashboard?erro=config");
    const state = crypto.randomUUID();
    return redirect(
      "https://id.twitch.tv/oauth2/authorize?" +
        new URLSearchParams({
          response_type: "code",
          client_id: client,
          redirect_uri,
          scope,
          state,
          force_verify: "true",
        }),
      cookie("state", state, 600),
    );
  }
  if (path === "/auth/callback" && method === "GET") {
    const clear = cookie("state", "", 0);
    const fail = () => redirect("/dashboard?erro=login", clear);
    if (!q.get("code") || !q.get("state") || q.get("state") !== read("state"))
      return fail();
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: client,
        client_secret: env.TWITCH_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: q.get("code"),
        redirect_uri,
      }),
    });
    if (!res.ok) return fail();
    const { access_token, expires_in } = await res.json();
    if (!access_token || !(expires_in > 0)) return fail();
    const id = crypto.randomUUID(),
      ttl = Math.min(14400, expires_in);
    await env.DB.batch([
      sql("DELETE FROM sessions WHERE expires<=? OR id=?", Date.now(), sid),
      sql(
        "INSERT INTO sessions VALUES(?,?,?)",
        id,
        access_token,
        Date.now() + ttl * 1000,
      ),
    ]);
    return redirect("/dashboard", clear, cookie("sid", id, ttl));
  }
  const session =
    sid &&
    (await sql(
      "SELECT token FROM sessions WHERE id=? AND expires>?",
      sid,
      Date.now(),
    ).first());
  const user = session ? await identity(session.token, client) : null;
  if (path === "/api/me" && method === "GET") return json({ user });
  if (!user) return error("Entre novamente pela Twitch.", 401);
  if (user.role === "Visitante")
    return error(
      "Apenas a moderação e o streamer podem alterar o catálogo.",
      403,
    );
  if (path !== "/api/commands" || !["POST", "DELETE"].includes(method))
    return error("Rota inválida.", 404);
  const body = await req.json().catch(() => null);
  const name =
    typeof body?.name === "string" ? body.name.trim().toLowerCase() : "";
  if (!/^![a-z0-9_]{1,32}$/.test(name)) return error("Nome inválido.", 400);
  if (method === "DELETE") {
    const result = await sql("DELETE FROM commands WHERE name=?", name).run();
    return result.meta.changes
      ? json({ ok: true })
      : error("Comando já removido.", 404);
  }
  if (!groups.includes(body.category)) return error("Categoria inválida.", 400);
  const result = await sql(
    "INSERT OR IGNORE INTO commands VALUES(?,?)",
    name,
    body.category,
  ).run();
  return result.meta.changes
    ? json({ ok: true }, 201)
    : error("Esse comando já existe.", 409);
}

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch {
      return new URL(req.url).pathname === "/auth/callback"
        ? redirect("/dashboard?erro=login")
        : error("Serviço indisponível. Tente novamente.", 503);
    }
  },
  async scheduled(event, env) {
    await env.DB.prepare("DELETE FROM sessions WHERE expires<=?")
      .bind(Date.now())
      .run();
  },
};
