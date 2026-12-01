import { config } from "../../mission.config";
import { fmtDate } from "../../shared/dates";
import type { Agent, Draft } from "./types";

/** Draft follow-up emails. Always first person singular ("I"), never "we". */
export const diplomat: Agent = {
  id: "diplomat",
  name: "Diplomat",
  role: "Drafts partner follow-up emails",
  room: "partners",
  color: "#FF4FD8",
  run({ snap, today, revisions }) {
    const drafts: Draft[] = [];
    const sig = `${config.company.signature.name}\n${config.company.signature.title}`;
    for (const p of snap.partners) {
      if (!p.nextFollowUp || p.nextFollowUp > today || p.stage === "Lost") continue;
      const key = `followup:${p.id}:${p.nextFollowUp}`;
      const rev = revisions[key];
      const variant = rev ? rev.version % 2 : 0;
      const last = snap.partnerNotes.filter((n) => n.partnerId === p.id).sort((a, b) => b.date.localeCompare(a.date))[0];
      const hello = p.contactName && !/buyer|manager|owner|editor/i.test(p.contactName) ? `Hi ${p.contactName.split(" ")[0]},` : "Hello,";
      const topic = p.nextAction || "our conversation";
      const lines =
        variant === 0
          ? [
              hello,
              "",
              `I hope you're well. I'm following up on ${last ? `my ${last.kind} from ${fmtDate(last.date)}` : "my last message"} about ${topic.charAt(0).toLowerCase() + topic.slice(1)}.`,
              stageLine(p.stage, p.type),
              "Would a short call this week work for you? I'm happy to adapt to your schedule.",
              "",
              "Best regards,",
              sig,
            ]
          : [
              hello,
              "",
              `A quick note from me: ${topic.charAt(0).toLowerCase() + topic.slice(1)}.`,
              "Just let me know what works for you and I'll take care of the rest.",
              "",
              "Thanks,",
              sig,
            ];
      drafts.push({
        kind: "email",
        title: `Follow-up email to ${p.name}`,
        body: lines.join("\n") + (rev ? `\n\n— Revised after your note: "${rev.note}"` : ""),
        payload: { partnerId: p.id, to: p.email, subject: subjectFor(p.stage, p.name) },
        dedupeKey: key,
        isDemo: p.isDemo,
      });
    }
    return drafts;
  },
};

function stageLine(stage: string, type: string) {
  if (type === "Press") return "I can send a sample and high-resolution photos whenever suits you.";
  if (type === "Collaborator") return "I'd love to set this up together and I can send the products this week.";
  switch (stage) {
    case "Lead":
    case "Contacted":
      return "I've attached our catalogue and I can send samples of the smartglasses if that helps.";
    case "Meeting":
      return "I'll bring samples so you can try the smartglasses yourself.";
    case "Proposal":
      return "I wanted to check whether you had a chance to look at my proposal, and whether anything needs adjusting.";
    default:
      return "I wanted to check how the products are doing and whether you need more stock before the holidays.";
  }
}

const subjectFor = (stage: string, name: string) =>
  stage === "Proposal" ? `InnoMetrics proposal for ${name}` : stage === "Won" ? "InnoMetrics: re-order and next steps" : "InnoMetrics smartglasses: following up";
