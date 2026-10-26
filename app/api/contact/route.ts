import { Resend } from "resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// ponytail: no rate limiting; add one (e.g. Upstash/Vercel KV) if spam gets past the honeypot.
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return Response.json({ error: "invalid" }, { status: 400 });

  // Honeypot: real users never see this field. Pretend success so bots don't retry.
  if (str(body.company)) return Response.json({ ok: true });

  const name = str(body.name);
  const email = str(body.email);
  const message = str(body.message);
  if (
    name.length < 1 || name.length > 200 ||
    email.length > 320 || !EMAIL_RE.test(email) ||
    message.length < 1 || message.length > 5000
  ) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const { RESEND_API_KEY, CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_FROM_EMAIL || !CONTACT_TO_EMAIL) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }

  try {
    const { error } = await new Resend(RESEND_API_KEY).emails.send({
      from: CONTACT_FROM_EMAIL,
      to: CONTACT_TO_EMAIL,
      replyTo: email,
      subject: `Tokup contact: ${name.replace(/[\r\n]+/g, " ")}`,
      text: `From: ${name} <${email}>\n\n${message}`,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("contact send failed", e);
    return Response.json({ error: "send_failed" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
