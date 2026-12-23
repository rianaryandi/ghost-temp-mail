// Proxy tipis ke API publik Guerrilla Mail. Tidak menyimpan apa pun di server:
// sid_token milik pengguna diteruskan per-request dan hanya disimpan di browser pengguna.
const BASE = "https://api.guerrillamail.com/ajax.php";

async function upstream(params) {
  const url = BASE + "?" + new URLSearchParams(params).toString();
  const r = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (GhostTempMail)", Accept: "application/json" },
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
}

const SID_RE = /^[A-Za-z0-9_-]{8,128}$/;
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;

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
  const sid = String(body.sid || "");
  try {
    let data;
    if (action === "create") {
      data = await upstream({ f: "get_email_address", lang: "en" });
    } else if (action === "list" || action === "read" || action === "change" || action === "forget") {
      if (!SID_RE.test(sid)) { res.status(400).json({ ok: false, error: "sid_invalid" }); return; }
      if (action === "list") {
        data = await upstream({ f: "get_email_list", offset: "0", sid_token: sid });
      } else if (action === "read") {
        const id = String(body.id || "");
        if (!/^\d{1,12}$/.test(id)) { res.status(400).json({ ok: false, error: "id_invalid" }); return; }
        data = await upstream({ f: "fetch_email", email_id: id, sid_token: sid });
      } else if (action === "change") {
        const user = String(body.user || "").toLowerCase();
        if (!USER_RE.test(user)) { res.status(400).json({ ok: false, error: "user_invalid" }); return; }
        data = await upstream({ f: "set_email_user", email_user: user, lang: "en", sid_token: sid });
      } else {
        data = await upstream({ f: "forget_me", sid_token: sid });
      }
    } else {
      res.status(400).json({ ok: false, error: "action_invalid" });
      return;
    }
    res.status(200).json({ ok: true, data });
  } catch (e) {
    res.status(e.status || 502).json({ ok: false, error: "upstream_failed" });
  }
};
