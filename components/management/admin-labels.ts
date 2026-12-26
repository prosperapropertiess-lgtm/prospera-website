import type { Tone } from "@/components/admin/kit";

export const STAGE_LABEL: Record<string, [string, Tone]> = {
  draft: ["Draft", "grey"], awaiting_signatures: ["Signing", "blue"], collecting_files: ["Adding files", "blue"], processing: ["Reading files", "blue"],
  waiting_on_owner: ["Waiting on owner", "amber"], staff_review: ["Our review", "amber"], handover: ["Handover", "amber"], ready: ["Ready to start", "green"],
  active: ["Managing", "green"], paused: ["Paused", "grey"], cancelled: ["Cancelled", "grey"], declined: ["Declined", "grey"],
};
