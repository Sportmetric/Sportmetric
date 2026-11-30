import "server-only";
import type { Lead } from "./types";
import { NOTIFY_EMAIL, SITE_URL } from "./config";

/**
 * Emails are sent with Resend (resend.com).
 * RESEND_API_KEY  – your Resend key
 * EMAIL_FROM      – sender, e.g. "Innometrics <hotels@innoware.gr>" (the domain must be verified in Resend)
 * If RESEND_API_KEY is missing, emails are only printed in the server log.
 */
async function send(to: string, subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Innometrics <onboarding@resend.dev>";
  if (!key) {
    console.log(`[email skipped – no RESEND_API_KEY] to=${to} subject="${subject}"`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, reply_to: replyTo }),
  });
  if (!res.ok) {
    console.error("Resend error", res.status, await res.text());
    return false;
  }
  return true;
}

const esc = (v: unknown) =>
  String(v ?? "—").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const shell = (body: string) => `
<div style="background:#f4f1ea;padding:32px 12px;font-family:Helvetica,Arial,sans-serif;color:#141a4a">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
    <div style="background:linear-gradient(120deg,#0b1033,#2a1260 55%,#5b2a9e);padding:28px 32px;color:#fff;letter-spacing:4px;font-weight:bold;font-size:14px">INNOMETRICS</div>
    <div style="padding:32px;font-size:15px;line-height:1.6">${body}</div>
  </div>
</div>`;

const DURATION: Record<string, string> = { season: "One season", annual: "Full year", event: "Single event" };

export async function notifyTeam(lead: Lead) {
  const rows: [string, unknown][] =
    lead.kind === "demo"
      ? [
          ["Requested slot", `${lead.demo_at} (${lead.demo_timezone})`],
          ["Hotel", lead.hotel_name],
          ["Name", lead.contact_name],
          ["Email", lead.email],
          ["Phone / WhatsApp", lead.phone],
        ]
      : [
          ["Hotel", lead.hotel_name],
          ["Country / city", [lead.country, lead.city].filter(Boolean).join(", ")],
          ["Rooms", lead.rooms],
          ["Contact", `${lead.contact_name}${lead.contact_role ? " – " + lead.contact_role : ""}`],
          ["Email", lead.email],
          ["Phone / WhatsApp", lead.phone],
          ["Glasses", lead.quantity],
          ["Period", DURATION[lead.duration || ""] || lead.duration],
          ["Custom branding", lead.branding],
          ["Comments", lead.comments],
          ["Page language", lead.lang],
        ];
  const table = rows
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#6b6f93;vertical-align:top">${k}</td><td style="padding:6px 0"><b>${esc(v)}</b></td></tr>`)
    .join("");
  const title = lead.kind === "demo" ? "New demo call request" : "New quote request";
  return send(
    NOTIFY_EMAIL,
    `${title}: ${lead.hotel_name}`,
    shell(`<h2 style="margin:0 0 16px">${title}</h2><table style="border-collapse:collapse">${table}</table>
      <p style="margin-top:24px"><a href="${SITE_URL}/admin" style="color:#5b2a9e">Open the admin page</a></p>`),
    lead.email,
  );
}

export async function confirmToGuest(lead: Lead) {
  const name = esc(lead.contact_name.split(" ")[0]);
  const body =
    lead.kind === "demo"
      ? `<p>Dear ${name},</p>
         <p>Thank you for your interest in Innometrics smartglasses for <b>${esc(lead.hotel_name)}</b>.</p>
         <p>We have received your request for a demo call on <b>${esc(lead.demo_at)}</b> (${esc(lead.demo_timezone)}). We will confirm the slot and send you the video-call link shortly.</p>`
      : `<p>Dear ${name},</p>
         <p>Thank you for requesting a quote for Innometrics smartglasses at <b>${esc(lead.hotel_name)}</b>.</p>
         <p>Our team is reviewing your request${lead.quantity ? ` for <b>${esc(lead.quantity)} pairs</b>` : ""} and will get back to you within one business day with a tailored proposal.</p>`;
  return send(
    lead.email,
    lead.kind === "demo" ? "Your Innometrics demo call request" : "We received your quote request – Innometrics",
    shell(`${body}
      <p>If you have any questions in the meantime, simply reply to this email.</p>
      <p style="margin-top:28px">Warm regards,<br/><b>The Innometrics team</b><br/><a href="mailto:${NOTIFY_EMAIL}" style="color:#5b2a9e">${NOTIFY_EMAIL}</a></p>`),
    NOTIFY_EMAIL,
  );
}
