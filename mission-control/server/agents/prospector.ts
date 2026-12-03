import { config } from "../../mission.config";
import { addDays } from "../../shared/dates";
import type { Agent, Draft } from "./types";

/** What to say depending on the time of year. */
function season(today: string) {
  const m = Number(today.slice(5, 7));
  if (m >= 10 || m === 1 && Number(today.slice(8, 10)) <= 5)
    return { subject: "Εταιρικά δώρα Χριστουγέννων", phrase: "για τα Χριστούγεννα και την Πρωτοχρονιά", deadline: "πριν από τις γιορτές" };
  if (m <= 4) return { subject: "Εταιρικά δώρα Πάσχα", phrase: "για το Πάσχα", deadline: "πριν από το Πάσχα" };
  if (m <= 8) return { subject: "Δώρα για το καλοκαίρι και τα εταιρικά σας events", phrase: "για το καλοκαίρι και τα εταιρικά σας events", deadline: "στην ημερομηνία που θα χρειαστείτε" };
  return { subject: "Εταιρικά δώρα για το τέλος της χρονιάς", phrase: "για το τέλος της χρονιάς", deadline: "έγκαιρα για τις γιορτές" };
}

/**
 * Prospector: every morning drafts intro emails to companies for corporate gifts with the W610.
 * Companies come from the Partner Lounge: type "Corporate", stage "Lead" (add them by hand or import a CSV).
 * Greek, first person singular. Nothing is sent: Approve logs it and moves the company to "Contacted".
 */
export const prospector: Agent = {
  id: "prospector",
  name: "Prospector",
  role: "Writes daily intro emails to companies",
  room: "revenue",
  color: "#FFE07A",
  run({ snap, today, revisions }) {
    const done = new Set(snap.approvals.filter((a) => a.agent === "prospector" && a.status !== "revision" && a.status !== "superseded").map((a) => a.dedupeKey));
    const leads = snap.partners
      .filter((p) => p.type === "Corporate" && p.stage === "Lead" && (!p.nextFollowUp || p.nextFollowUp <= addDays(today, 30)))
      .filter((p) => !done.has(`outreach:${p.id}`) || revisions[`outreach:${p.id}`])
      .sort((a, b) => Number(!!b.email) - Number(!!a.email) || a.name.localeCompare(b.name))
      .slice(0, config.outreach.perDay);
    const s = season(today);
    const sig = `${config.outreach.signature.name}\n${config.outreach.signature.title}`;
    const drafts: Draft[] = [];
    for (const p of leads) {
      const key = `outreach:${p.id}`;
      const rev = revisions[key];
      const first = p.contactName.trim().split(/\s+/)[0];
      const hello = /^[A-ZΑ-ΩΆ-Ώ][a-zα-ωά-ώ]+$/.test(first) && !/buyer|manager|hr|office|υπεύθυν/i.test(p.contactName) ? `Καλησπέρα ${first},` : "Καλησπέρα σας,";
      const company = p.name.replace(/\s*\(demo\)\s*/i, "");
      const body =
        (rev?.version ?? 0) % 2 === 0
          ? [
              hello,
              "",
              `Είμαι ο ${config.outreach.signature.name} από την InnoMetrics. Σας γράφω γιατί ετοιμάζω προτάσεις για εταιρικά δώρα ${s.phrase} και πιστεύω ότι τα έξυπνα γυαλιά W610 θα ταίριαζαν στην ${company}.`,
              "",
              "Τα W610 έχουν ενσωματωμένα ηχεία για μουσική και κλήσεις χωρίς ακουστικά, σε εκδοχές με φακούς ηλίου, anti-blue για το γραφείο ή φωτοχρωμικούς. Τα βρίσκετε ήδη στα Hondos Center.",
              "",
              "Για εταιρικές παραγγελίες μπορώ να:",
              "• βάλω το λογότυπό σας στο κουτί,",
              "• κάνω ειδική τιμή ανάλογα με την ποσότητα,",
              `• παραδώσω ${s.deadline}.`,
              "",
              "Θα σας ενδιέφερε να σας στείλω την πρόταση με τιμές ή να σας φέρω ένα ζευγάρι να το δοκιμάσετε;",
              "",
              "Με εκτίμηση,",
              sig,
            ]
          : [
              hello,
              "",
              `Είμαι ο ${config.outreach.signature.name} από την InnoMetrics. Ένα δώρο ${s.phrase} που οι συνεργάτες σας θα χρησιμοποιούν κάθε μέρα: τα έξυπνα γυαλιά W610, με μουσική και κλήσεις χωρίς ακουστικά.`,
              "",
              "Μπορώ να βάλω το λογότυπό σας στο κουτί και να σας κάνω τιμή ανάλογα με την ποσότητα. Να σας στείλω μια σύντομη πρόταση;",
              "",
              "Ευχαριστώ,",
              sig,
            ];
      drafts.push({
        kind: "outreach",
        title: `Email γνωριμίας: ${company}`,
        body: body.join("\n") + (rev?.note ? `\n\n— Νέα εκδοχή μετά τη σημείωσή σας: "${rev.note}"` : ""),
        payload: { partnerId: p.id, to: p.email, subject: `${s.subject}: έξυπνα γυαλιά W610 με το λογότυπό σας` },
        dedupeKey: key,
        isDemo: p.isDemo,
      });
    }
    return drafts;
  },
};
