// Proxy tipis ke 3 API temp mail publik gratis (tanpa key):
// 1. Guerrilla Mail  2. 1sec.email  3. Maildrop
// Tidak menyimpan apa pun di server: sesi pengguna diteruskan per-request
// dan hanya disimpan di browser pengguna. Respons dinormalisasi supaya
// tampilan tidak peduli penyedianya.
const GUERRILLA = "https://api.guerrillamail.com/ajax.php";
const ONESEC = "https://1sec.email/api/v1";
const MAILDROP = "https://api.maildrop.cc/graphql";
const GUERRILLA_DOMAINS = ["sharklasers.com", "grr.la", "guerrillamail.com", "spam4.me",
  "guerrillamail.info", "guerrillamail.biz", "guerrillamail.de", "guerrillamail.net",
  "guerrillamail.org", "guerrillamailblock.com"];

async function fetchJson(url, opts) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, {
      ...opts,
      signal: ctl.signal,
      headers: { "User-Agent": "Mozilla/5.0 (GhostTempMail)", Accept: "application/json", ...(opts && opts.headers) },
    });
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 500) }; }
    if (!r.ok) {
      const e = new Error("upstream " + r.status);
      e.status = 502; e.data = data;
      throw e;
    }
    return data;
  } finally { clearTimeout(to); }
}

const SID_RE = /^[A-Za-z0-9_-]{8,128}$/;
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const ADDR_RE = /^[a-z0-9][a-z0-9._-]{2,40}@[a-z0-9.-]+\.[a-z]{2,}$/;

function normMail(m) {
  m = m || {};
  const from = m.mail_from || m.from || m.mailfrom || m.sender || "";
  const subj = m.mail_subject || m.subject || "";
  const date = m.mail_date || m.date || m.createdAt || m.created_at || m.timestamp || "";
  const excerpt = m.mail_excerpt || m.excerpt || m.preview || m.snippet || m.text || m.body || "";
  const body = m.mail_body || m.htmlBody || m.html || m.bodyHtml || m.data || m.body || m.text || "";
  return {
    mail_id: String(m.mail_id || m.id || ""),
    mail_from: typeof from === "object" ? (from.address || from.name || "") : String(from),
    mail_subject: String(subj),
    mail_date: String(date),
    mail_excerpt: String(excerpt).replace(/<[^>]*>/g, " ").slice(0, 200),
    mail_body: String(body),
    mail_read: String(m.mail_read != null ? m.mail_read : (m.read || m.seen ? "1" : "0")),
    content_type: /<[a-z][\s\S]*>/i.test(String(body)) ? "html" : "text",
  };
}

async function guerrilla(action, body) {
  const sid = String(body.sid || "");
  if (action === "create") {
    const d = await fetchJson(GUERRILLA + "?" + new URLSearchParams({ f: "get_email_address", lang: "en" }));
    return { provider: "guerrilla", address: d.email_addr, sid: d.sid_token, domains: GUERRILLA_DOMAINS };
  }
  if (!SID_RE.test(sid)) throw bad("sid_invalid");
  if (action === "list") {
    const d = await fetchJson(GUERRILLA + "?" + new URLSearchParams({ f: "get_email_list", offset: "0", sid_token: sid }));
    return { list: ((d && d.list) || []).map(normMail) };
  }
  if (action === "read") {
    const id = String(body.id || "");
    if (!/^\d{1,12}$/.test(id)) throw bad("id_invalid");
    const d = await fetchJson(GUERRILLA + "?" + new URLSearchParams({ f: "fetch_email", email_id: id, sid_token: sid }));
    return normMail(d);
  }
  if (action === "change") {
    const user = String(body.user || "").toLowerCase();
    if (!USER_RE.test(user)) throw bad("user_invalid");
    const d = await fetchJson(GUERRILLA + "?" + new URLSearchParams({ f: "set_email_user", email_user: user, lang: "en", sid_token: sid }));
    return { provider: "guerrilla", address: d.email_addr, sid: d.sid_token || sid, domains: GUERRILLA_DOMAINS };
  }
  throw bad("action_invalid");
}

async function onesec(action, body) {
  const address = String(body.address || "").toLowerCase();
  if (action === "create" || action === "change") {
    const d = await fetchJson(ONESEC + "/mailbox", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    if (!d || !d.address) throw bad("upstream_failed", 502);
    return { provider: "onesec", address: d.address, sid: "", domains: ["1sec.email"] };
  }
  if (!ADDR_RE.test(address) || !address.endsWith("@1sec.email")) throw bad("address_invalid");
  if (action === "list") {
    const d = await fetchJson(ONESEC + "/mailbox/" + encodeURIComponent(address) + "/messages");
    const list = (d && (d.messages || d.list)) || [];
    return { list: (Array.isArray(list) ? list : []).map(normMail) };
  }
  if (action === "read") {
    const id = String(body.id || "");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw bad("id_invalid");
    const d = await fetchJson(ONESEC + "/mailbox/" + encodeURIComponent(address) + "/messages/" + encodeURIComponent(id));
    return normMail(d && d.message ? d.message : d);
  }
  throw bad("action_invalid");
}

async function maildropGql(query) {
  const d = await fetchJson(MAILDROP, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!d || d.errors) throw bad("upstream_failed", 502);
  return d.data || {};
}

async function maildrop(action, body) {
  const address = String(body.address || "").toLowerCase();
  if (action === "create" || action === "change") {
    const user = String(body.user || "").toLowerCase();
    const name = USER_RE.test(user) ? user : "ghost" + Math.random().toString(36).slice(2, 10);
    return { provider: "maildrop", address: name + "@maildrop.cc", sid: "", domains: ["maildrop.cc"] };
  }
  if (!ADDR_RE.test(address) || !address.endsWith("@maildrop.cc")) throw bad("address_invalid");
  const mailbox = address.split("@")[0];
  if (action === "list") {
    const d = await maildropGql(`query { inbox(mailbox:${JSON.stringify(mailbox)}) { id mailfrom subject date } }`);
    return { list: (d.inbox || []).map(normMail) };
  }
  if (action === "read") {
    const id = String(body.id || "");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw bad("id_invalid");
    const d = await maildropGql(`query { message(mailbox:${JSON.stringify(mailbox)}, id:${JSON.stringify(id)}) { id mailfrom subject date html data } }`);
    if (!d.message) throw bad("not_found", 404);
    return normMail(d.message);
  }
  throw bad("action_invalid");
}

function bad(error, status) {
  const e = new Error(error);
  e.status = status || 400; e.code = error;
  return e;
}

const PROVIDERS = { guerrilla, onesec, maildrop };

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "method_not_allowed" });
    return;
  }
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const action = String(body.action || "");
  const provider = String(body.provider || "guerrilla");
  const fn = PROVIDERS[provider];
  if (!fn) { res.status(400).json({ ok: false, error: "provider_invalid" }); return; }
  try {
    const data = await fn(action, body);
    res.status(200).json({ ok: true, data });
  } catch (e) {
    res.status(e.status || 502).json({ ok: false, error: typeof e.code==="string"?e.code:"upstream_failed" });
  }
};
