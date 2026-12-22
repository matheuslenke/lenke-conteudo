// Autenticação de um único dono: sessão web (cookie assinado) e OAuth 2.1 para o MCP
// (metadados RFC 8414/9728, registro dinâmico RFC 7591, PKCE S256, refresh rotativo).
// Os dois usam a mesma senha (OWNER_PASSWORD_HASH, bcrypt).
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto"

import bcrypt from "bcryptjs"

const ACCESS_SECONDS = 3600
const REFRESH_DAYS = 90
const CODE_SECONDS = 600
const SESSION_DAYS = 30
const SCOPE = "conteudo"
export const COOKIE = "lc_session"

const sha256 = (value) => createHash("sha256").update(value).digest("hex")
const newToken = (prefix) => `${prefix}_${randomBytes(32).toString("base64url")}`
export const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char])

class OAuthError extends Error {
  constructor(status, code, description) { super(description); this.status = status; this.code = code }
}

function validRedirectUri(value) {
  if (typeof value !== "string" || value.length > 500) return false
  try {
    const url = new URL(value)
    if (url.hash) return false
    if (url.protocol === "https:") return true
    if (url.protocol === "http:") return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    return /^[a-z][a-z0-9+.-]*:$/.test(url.protocol) && !["javascript:", "data:", "file:", "vbscript:", "blob:", "about:"].includes(url.protocol)
  } catch {
    return false
  }
}

export function clientIp(req) {
  return String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || req.socket.remoteAddress || "unknown"
}

export function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie ?? "").split(";").map((part) => part.trim().split("=")).filter(([key]) => key).map(([key, ...rest]) => [key, decodeURIComponent(rest.join("="))]))
}

export function createAuth({ pool, publicUrl, ownerEmail, passwordHash, sessionSecret }) {
  const issuer = publicUrl
  const resource = `${publicUrl}/mcp`
  const secure = publicUrl.startsWith("https://")

  // ---------- senha e rate limit ----------

  async function allowAttempt(req) {
    const key = `login:${clientIp(req)}`
    await pool.query("delete from login_attempts where created_at < now() - interval '1 day'")
    const { rows } = await pool.query("select count(*)::int as n from login_attempts where key = $1 and created_at > now() - interval '10 minutes'", [key])
    if (rows[0].n >= 8) return false
    await pool.query("insert into login_attempts (key) values ($1)", [key])
    return true
  }

  async function checkPassword(req, email, password) {
    if (typeof password !== "string" || !password || password.length > 200) return "Informe e-mail e senha."
    if (!await allowAttempt(req)) return "Muitas tentativas. Aguarde 10 minutos."
    const emailOk = !ownerEmail || String(email ?? "").trim().toLowerCase() === ownerEmail
    const passwordOk = await bcrypt.compare(password, passwordHash)
    return emailOk && passwordOk ? null : "E-mail ou senha incorretos."
  }

  // ---------- sessão web ----------

  const sign = (payload) => createHmac("sha256", sessionSecret).update(payload).digest("base64url")

  const cookieDomain = (() => {
    try {
      const host = new URL(publicUrl).hostname
      if (host.endsWith(".prontera.tech")) return "; Domain=.prontera.tech"
    } catch {}
    return ""
  })()

  function sessionCookie() {
    const expires = Date.now() + SESSION_DAYS * 86400_000
    const payload = `${expires}.${randomBytes(8).toString("hex")}`
    return `${COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}${cookieDomain}`
  }
  const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}${cookieDomain}`

  function hasSession(req) {
    const value = parseCookies(req)[COOKIE]
    if (!value) return false
    const index = value.lastIndexOf(".")
    const payload = value.slice(0, index)
    const signature = Buffer.from(value.slice(index + 1))
    const expected = Buffer.from(sign(payload))
    if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return false
    return Number(payload.split(".")[0]) > Date.now()
  }

  // ---------- OAuth ----------

  const authorizationServerMetadata = () => ({
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
  })

  const protectedResourceMetadata = () => ({
    resource,
    authorization_servers: [issuer],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Conteúdo Lenke",
  })

  async function getClient(clientId) {
    if (typeof clientId !== "string" || clientId.length > 100) return null
    const { rows } = await pool.query("select client_id, client_name, redirect_uris from mcp_oauth_clients where client_id = $1", [clientId])
    return rows[0] ?? null
  }

  async function register(body) {
    const redirectUris = body?.redirect_uris
    if (!Array.isArray(redirectUris) || !redirectUris.length || redirectUris.length > 10 || !redirectUris.every(validRedirectUri)) {
      throw new OAuthError(400, "invalid_redirect_uri", "redirect_uris deve ter de 1 a 10 URIs https (ou http de loopback).")
    }
    const method = body.token_endpoint_auth_method ?? "none"
    if (method !== "none") throw new OAuthError(400, "invalid_client_metadata", "Apenas clientes públicos (token_endpoint_auth_method=none) com PKCE.")
    const clientName = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 80) : "Cliente MCP"
    const clientId = `mcp_${randomUUID()}`
    await pool.query("insert into mcp_oauth_clients (client_id, client_name, redirect_uris) values ($1, $2, $3)", [clientId, clientName, redirectUris])
    return {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: SCOPE,
    }
  }

  async function readAuthorizeParams(params) {
    const client = await getClient(params.get("client_id"))
    if (!client) throw new OAuthError(400, "invalid_client", "Cliente desconhecido. Remova e adicione o conector de novo.")
    const redirectUri = params.get("redirect_uri") ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : null)
    if (!redirectUri || !client.redirect_uris.includes(redirectUri)) throw new OAuthError(400, "invalid_request", "redirect_uri não registrado para este cliente.")
    const state = params.get("state") ?? ""
    const redirectError = (code, description) => {
      const url = new URL(redirectUri)
      url.searchParams.set("error", code)
      url.searchParams.set("error_description", description)
      if (state) url.searchParams.set("state", state)
      return url.toString()
    }
    if (params.get("response_type") !== "code") return { errorRedirect: redirectError("unsupported_response_type", "Use response_type=code.") }
    const challenge = params.get("code_challenge") ?? ""
    if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) {
      return { errorRedirect: redirectError("invalid_request", "PKCE S256 é obrigatório.") }
    }
    const requestedResource = params.get("resource")
    if (requestedResource && requestedResource.replace(/\/$/, "") !== resource && requestedResource.replace(/\/$/, "") !== issuer) {
      return { errorRedirect: redirectError("invalid_target", "Recurso desconhecido.") }
    }
    return { client, redirectUri, state, challenge, resource: requestedResource ?? "" }
  }

  function page(title, inner) {
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${escapeHtml(title)}</title>
<meta name="theme-color" content="#c40e24">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Conteúdo">
<style>
  @font-face{font-family:Silkscreen;src:url(/fonts/silkscreen-400.woff2) format("woff2");font-display:swap}
  @font-face{font-family:Sora;font-weight:700;src:url(/fonts/sora-700.woff2) format("woff2");font-display:swap}
  @font-face{font-family:Inter;font-weight:400;src:url(/fonts/inter-400.woff2) format("woff2");font-display:swap}
  @font-face{font-family:Inter;font-weight:600;src:url(/fonts/inter-600.woff2) format("woff2");font-display:swap}
  /* Lenke Pixel: login é momento de marca — vermelho da foto, revoada tonal andando, cartão preto com sombra dura amarela. */
  :root{color-scheme:dark;--preto:#07070b;--grafite:#12121a;--linha:#2a2a3a;--vermelho:#c40e24;--neon:#ff2e3f;--amarelo:#ffd23f;--azul:#00a3ff;--gelo:#f4f6ff;--cinza:#9aa3b8;--erro:#ff8a95;
    font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
  *{box-sizing:border-box}
  body{margin:0;min-height:100dvh;display:grid;place-items:center;background:var(--vermelho);color:var(--gelo);padding:max(24px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom));overflow-x:clip}
  body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:var(--preto);opacity:.2;-webkit-mask:url(/patterns/ducks-mask.svg) 0 0/384px 136px repeat;mask:url(/patterns/ducks-mask.svg) 0 0/384px 136px repeat;animation:drift 24s steps(48,end) infinite}
  @keyframes drift{to{-webkit-mask-position:384px 136px;mask-position:384px 136px}}
  main{position:relative;z-index:1;width:min(400px,100%);padding:30px 26px 26px;background:var(--preto);box-shadow:inset 0 0 0 1px var(--linha);filter:drop-shadow(8px 8px 0 var(--amarelo));animation:in .5s linear(0,.045,.268,.543,.782,.949,1.042,1.078,1.078,1.049,1.018,1,.994,.995,.998,1)}
  @keyframes in{from{opacity:0;transform:translateY(14px)}}
  @media (prefers-reduced-motion:reduce){main,body::before{animation:none}}
  .mark{display:flex;align-items:center;gap:12px;margin-bottom:22px;font:400 16px Silkscreen,ui-monospace,monospace;text-transform:uppercase}
  .mark img{width:52px;height:52px;image-rendering:pixelated;filter:drop-shadow(3px 3px 0 var(--amarelo))}
  .mark b{color:var(--neon);font-weight:400}
  h1{font:700 28px/1.1 Sora,Inter,system-ui,sans-serif;letter-spacing:-.02em;margin:0 0 6px}
  p{margin:0 0 20px;line-height:1.5;color:var(--cinza);font-size:15px}
  label{display:block;font:500 11.5px "JetBrains Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#c3cadf;margin:14px 0 6px}
  input{width:100%;height:46px;padding:0 14px;border:0;border-radius:0;box-shadow:inset 0 0 0 1px var(--linha);font:inherit;font-size:16px;background:var(--grafite);color:var(--gelo);outline:none;transition:box-shadow .12s}
  input:focus{box-shadow:inset 0 0 0 2px var(--azul),3px 3px 0 var(--azul)}
  button{margin-top:24px;width:100%;height:48px;border:0;border-radius:0;background:var(--vermelho);color:#fff;font:inherit;font-size:16px;font-weight:600;cursor:pointer;box-shadow:4px 4px 0 var(--amarelo);transition:transform .12s,box-shadow .12s,background .12s}
  button:hover{background:#e01a30;transform:translate(-1px,-1px);box-shadow:5px 5px 0 var(--amarelo)}button:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--amarelo);transition-duration:.06s}
  button:focus-visible{outline:2px solid var(--azul);outline-offset:3px}
  .err{color:var(--erro);font-size:14px;margin:0 0 6px;padding:10px 12px;background:rgb(255 107 120/.12);box-shadow:inset 3px 0 0 var(--neon)}
  ul{margin:0 0 6px;padding:12px 14px 12px 30px;font-size:14px;line-height:1.55;color:#c3cadf;background:rgb(0 163 255/.1);box-shadow:inset 3px 0 0 var(--azul)}
  small{display:block;margin-top:16px;color:var(--cinza);font-size:12px;word-break:break-all;text-align:center;font-family:"JetBrains Mono",ui-monospace,monospace}
  strong{color:var(--gelo)}
</style></head><body><main><div class="mark"><img src="/icons/icon.svg" alt="" width="52" height="52"><span>lenke<b>.</b>ai</span></div>${inner}</main></body></html>`
  }

  function loginFields(email) {
    return `<label for="email">E-mail</label><input id="email" name="email" type="email" autocomplete="username" ${ownerEmail ? "required" : ""} value="${escapeHtml(email)}">
<label for="password">Senha</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus>`
  }

  function authorizePage({ client, redirectUri, state, challenge, resource: requestedResource, error, email }) {
    const host = new URL(redirectUri).host || redirectUri
    const hidden = { client_id: client.client_id, redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: "S256", response_type: "code", resource: requestedResource }
    return page("Conectar ao Conteúdo Lenke", `<h1>Conectar ao Conteúdo Lenke</h1>
<p><strong>${escapeHtml(client.client_name)}</strong> quer acessar seu planejamento de conteúdo.</p>
<ul><li>Ver e editar posts, pilares e o perfil editorial</li><li>Ler as novidades coletadas e buscar páginas</li></ul>
${error ? `<p class="err">${escapeHtml(error)}</p>` : ""}
<form method="post" action="/oauth/authorize">
${Object.entries(hidden).map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`).join("\n")}
${loginFields(email)}
<button type="submit">Entrar e autorizar</button>
</form>
<small>Depois de autorizar, você volta para ${escapeHtml(host)}.</small>`)
  }

  function loginPage(error = "", email = "", next = "/") {
    return page("Entrar — Conteúdo Lenke", `<script src="/login-hash.js"></script><h1>Conteúdo Lenke</h1><p>Planejamento de conteúdo do @lenke.ai e do LinkedIn.</p>
${error ? `<p class="err">${escapeHtml(error)}</p>` : ""}
<form method="post" action="/login"><input type="hidden" name="next" value="${escapeHtml(next)}">${loginFields(email)}<button type="submit">Entrar</button></form>`)
  }

  async function issueCode({ client, redirectUri, state, challenge }) {
    const code = newToken("lcode")
    await pool.query(
      `insert into mcp_oauth_codes (code_hash, client_id, redirect_uri, code_challenge, expires_at)
       values ($1, $2, $3, $4, now() + make_interval(secs => $5))`,
      [sha256(code), client.client_id, redirectUri, challenge, CODE_SECONDS],
    )
    const url = new URL(redirectUri)
    url.searchParams.set("code", code)
    if (state) url.searchParams.set("state", state)
    url.searchParams.set("iss", issuer)
    return url.toString()
  }

  async function issueTokens(db, clientId) {
    const access = newToken("lat")
    const refresh = newToken("lrt")
    await db.query(
      `insert into mcp_tokens (token_hash, kind, client_id, expires_at) values
       ($1, 'access', $3, now() + make_interval(secs => $4)),
       ($2, 'refresh', $3, now() + make_interval(days => $5))`,
      [sha256(access), sha256(refresh), clientId, ACCESS_SECONDS, REFRESH_DAYS],
    )
    return { access_token: access, token_type: "Bearer", expires_in: ACCESS_SECONDS, refresh_token: refresh, scope: SCOPE }
  }

  async function token(body) {
    const db = await pool.connect()
    try {
      await db.query("begin")
      let result
      if (body.grant_type === "authorization_code") {
        const { rows } = await db.query(
          `update mcp_oauth_codes set used_at = now() where code_hash = $1 and used_at is null and expires_at > now()
           returning client_id, redirect_uri, code_challenge`,
          [sha256(String(body.code ?? ""))],
        )
        const code = rows[0]
        if (!code || (body.client_id && body.client_id !== code.client_id)) throw new OAuthError(400, "invalid_grant", "Código inválido ou expirado.")
        if (body.redirect_uri && body.redirect_uri !== code.redirect_uri) throw new OAuthError(400, "invalid_grant", "redirect_uri diferente do usado na autorização.")
        const verifier = String(body.code_verifier ?? "")
        if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || createHash("sha256").update(verifier).digest("base64url") !== code.code_challenge) {
          throw new OAuthError(400, "invalid_grant", "code_verifier inválido.")
        }
        result = await issueTokens(db, code.client_id)
      } else if (body.grant_type === "refresh_token") {
        const { rows } = await db.query(
          `update mcp_tokens set revoked_at = now()
           where token_hash = $1 and kind = 'refresh' and revoked_at is null and expires_at > now() returning client_id`,
          [sha256(String(body.refresh_token ?? ""))],
        )
        const previous = rows[0]
        if (!previous || (body.client_id && body.client_id !== previous.client_id)) throw new OAuthError(400, "invalid_grant", "Refresh token inválido ou expirado.")
        result = await issueTokens(db, previous.client_id)
      } else {
        throw new OAuthError(400, "unsupported_grant_type", "Use authorization_code ou refresh_token.")
      }
      await db.query("commit")
      return result
    } catch (error) {
      await db.query("rollback")
      throw error
    } finally {
      db.release()
    }
  }

  /** true se o bearer token do MCP for válido. */
  async function authenticateBearer(req) {
    const match = /^Bearer\s+(\S+)$/i.exec(String(req.headers.authorization ?? ""))
    if (!match) return false
    const { rowCount } = await pool.query(
      `update mcp_tokens set last_used_at = now()
       where token_hash = $1 and kind in ('access', 'personal') and revoked_at is null and expires_at > now()`,
      [sha256(match[1])],
    )
    return rowCount > 0
  }

  async function createPersonalToken(label, days = 365) {
    const value = newToken("lpt")
    await pool.query(
      "insert into mcp_tokens (token_hash, kind, label, expires_at) values ($1, 'personal', $2, now() + make_interval(days => $3))",
      [sha256(value), label, days],
    )
    return value
  }

  // ---------- HTTP ----------

  const json = (res, status, body, extra = {}) =>
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", ...extra }).end(JSON.stringify(body))
  const PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; frame-ancestors 'none'; form-action 'self' https: http://localhost:* http://127.0.0.1:*"
  // Só o login carrega script (login-hash.js); a tela de autorização do OAuth continua sem nenhum.
  const LOGIN_HEADERS = { "Content-Security-Policy": `${PAGE_CSP}; script-src 'self'` }
  const html = (res, status, body, extra = {}) =>
    res.writeHead(status, {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
      "Content-Security-Policy": PAGE_CSP,
      "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", ...extra,
    }).end(body)

  function parseForm(raw, contentType) {
    if (String(contentType ?? "").includes("application/json")) {
      const value = JSON.parse(raw || "{}")
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === "string" ? item : JSON.stringify(item)]))
    }
    return Object.fromEntries(new URLSearchParams(raw))
  }

  const safeNext = (value) => (typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/")

  /** Atende /login, /logout, /.well-known/* e /oauth/*. Devolve false quando a rota não é daqui. */
  async function handle(req, res, url, readBody) {
    const path = url.pathname
    if (path === "/login") {
      if (req.method === "GET") { html(res, 200, loginPage("", "", safeNext(url.searchParams.get("next"))), LOGIN_HEADERS); return true }
      const form = Object.fromEntries(new URLSearchParams((await readBody(req, 16 * 1024)).toString("utf8")))
      const error = await checkPassword(req, form.email, form.password)
      if (error) { html(res, 200, loginPage(error, form.email, safeNext(form.next)), LOGIN_HEADERS); return true }
      res.writeHead(303, { Location: safeNext(form.next), "Set-Cookie": sessionCookie() }).end()
      return true
    }
    if (path === "/logout") {
      res.writeHead(303, { Location: "/login", "Set-Cookie": clearCookie() }).end()
      return true
    }
    if (req.method === "OPTIONS" && (path.startsWith("/.well-known/") || path.startsWith("/oauth/"))) {
      res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version" }).end()
      return true
    }
    if (req.method === "GET" && (path === "/.well-known/oauth-protected-resource" || path === "/.well-known/oauth-protected-resource/mcp")) {
      json(res, 200, protectedResourceMetadata()); return true
    }
    if (req.method === "GET" && (path === "/.well-known/oauth-authorization-server" || path === "/.well-known/oauth-authorization-server/mcp"
      || path === "/.well-known/openid-configuration" || path === "/.well-known/openid-configuration/mcp" || path === "/mcp/.well-known/openid-configuration")) {
      json(res, 200, authorizationServerMetadata()); return true
    }
    if (!path.startsWith("/oauth/")) return false

    try {
      if (path === "/oauth/register" && req.method === "POST") {
        json(res, 201, await register(JSON.parse((await readBody(req, 64 * 1024)).toString("utf8") || "{}"))); return true
      }
      if (path === "/oauth/authorize" && (req.method === "GET" || req.method === "POST")) {
        const params = req.method === "GET" ? url.searchParams : new URLSearchParams((await readBody(req, 16 * 1024)).toString("utf8"))
        let request
        try {
          request = await readAuthorizeParams(params)
        } catch (error) {
          if (error instanceof OAuthError) { html(res, 400, page("Erro", `<h1>Não foi possível conectar</h1><p>${escapeHtml(error.message)}</p>`)); return true }
          throw error
        }
        if (request.errorRedirect) { res.writeHead(302, { Location: request.errorRedirect }).end(); return true }
        if (req.method === "GET") { html(res, 200, authorizePage(request)); return true }
        const email = String(params.get("email") ?? "")
        const error = await checkPassword(req, email, params.get("password"))
        if (error) { html(res, 200, authorizePage({ ...request, error, email })); return true }
        res.writeHead(302, { Location: await issueCode(request), "Cache-Control": "no-store" }).end()
        return true
      }
      if (path === "/oauth/token" && req.method === "POST") {
        json(res, 200, await token(parseForm((await readBody(req, 16 * 1024)).toString("utf8"), req.headers["content-type"]))); return true
      }
      if (path === "/oauth/revoke" && req.method === "POST") {
        const body = parseForm((await readBody(req, 16 * 1024)).toString("utf8"), req.headers["content-type"])
        if (body.token) await pool.query("update mcp_tokens set revoked_at = now() where token_hash = $1 and kind <> 'personal' and revoked_at is null", [sha256(String(body.token))])
        json(res, 200, {}); return true
      }
      json(res, 404, { error: "not_found" }); return true
    } catch (error) {
      if (error instanceof OAuthError) { json(res, error.status, { error: error.code, error_description: error.message }); return true }
      if (error instanceof SyntaxError) { json(res, 400, { error: "invalid_request", error_description: "Corpo inválido." }); return true }
      console.error("oauth failed:", error instanceof Error ? error.message : error)
      json(res, 500, { error: "server_error" }); return true
    }
  }

  return { handle, hasSession, authenticateBearer, createPersonalToken, resourceMetadataUrl: `${issuer}/.well-known/oauth-protected-resource` }
}
