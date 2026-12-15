// Adds a website subscriber to the right pen name's list in Resend.
// Netlify settings (Site configuration > Environment variables), never in the page:
//   RESEND_API_KEY         a Resend key with Full access
//   RESEND_SEGMENT_ANDERS  the list ID Echo Press shows under Pen names > Email
//   RESEND_SEGMENT_CHANDLER, RESEND_SEGMENT_HARPER  (only on sites that sign people up for them)
//   SUBSCRIBE_DEFAULT_LIST anders | chandler | harper, or several joined with commas (the lists used when the form doesn't say)
const API = process.env.RESEND_API_URL || "https://api.resend.com";

async function resend(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "User-Agent": "EchoPress-site/1.0" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { message: text }; }
  return { ok: r.ok, status: r.status, data };
}

function reply(req, ok, message, status = 200) {
  const wantsHtml = (req.headers.get("accept") || "").includes("text/html");
  if (wantsHtml) {
    const back = new URL(req.headers.get("referer") || "/", req.url);
    back.searchParams.set("subscribed", ok ? "1" : "0");
    return Response.redirect(back.toString(), 303);
  }
  return new Response(JSON.stringify({ ok, message }), { status, headers: { "Content-Type": "application/json" } });
}

export default async (req) => {
  if (req.method !== "POST") return new Response("", { status: 405 });
  let f = {};
  try {
    const type = req.headers.get("content-type") || "";
    if (type.includes("application/json")) f = await req.json();
    else f = Object.fromEntries(await req.formData());
  } catch { return reply(req, false, "That didn't come through. Try again?", 400); }

  if (f.company) return reply(req, true, "Thanks!"); // a hidden field only robots fill in
  const email = String(f.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320) return reply(req, false, "That email address doesn't look right.", 400);
  const lists = String(f.list || process.env.SUBSCRIBE_DEFAULT_LIST || "").toLowerCase().split(",").map((x) => x.replace(/[^a-z]/g, "")).filter(Boolean);
  const segments = [...new Set(lists.map((l) => process.env[`RESEND_SEGMENT_${l.toUpperCase()}`]))];
  if (!segments.length || segments.some((s) => !s) || !process.env.RESEND_API_KEY) return reply(req, false, "Sign-up isn't set up yet.", 500);
  const first = String(f.first_name || f.name || "").trim().split(/\s+/)[0].slice(0, 60);

  const made = await resend("POST", "/contacts", { email, ...(first ? { first_name: first } : {}), unsubscribed: false, segments: segments.map((id) => ({ id })) });
  if (!made.ok) {
    // Already a contact (maybe on another pen name's list, or once unsubscribed): switch them back on and add this list.
    const upd = await resend("PATCH", `/contacts/${encodeURIComponent(email)}`, { unsubscribed: false, ...(first ? { first_name: first } : {}) });
    let added = false;
    for (const s of segments) added = (await resend("POST", `/contacts/${encodeURIComponent(email)}/segments/${s}`)).ok || added;
    if (!upd.ok && !added) {
      console.log("Resend said:", made.status, made.data, upd.status, upd.data);
      return reply(req, false, "Something went wrong. Try again in a minute?", 502);
    }
  }
  // Notify site owner of new subscriber (fire-and-forget)
  const referer = req.headers.get("referer") || "unknown page";
  const notifyTo = process.env.SUBSCRIBE_NOTIFY_EMAIL;
  if (notifyTo) {
    resend("POST", "/emails", {
      from: "Anders Edwards Site <noreply@andersedwards.com>",
      to: notifyTo,
      subject: `New subscriber: ${email}`,
      html: `<p><strong>${email}</strong>${first ? ` (${first})` : ""} just subscribed.</p><p>From: ${referer}<br>List: ${lists.join(", ")}<br>Time: ${new Date().toISOString()}</p>`,
    }).catch(() => {}); // don't block the response if notification fails
  }

  return reply(req, true, "You're in! Check your inbox for a welcome email.");
};

export const config = { path: "/api/subscribe" };
