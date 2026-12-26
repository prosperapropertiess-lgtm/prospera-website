import type { Tone } from "@/components/admin/kit";

export const STAGE_LABEL: Record<string, [string, Tone]> = {
  draft: ["Draft", "grey"], awaiting_signatures: ["Signing", "blue"], collecting_files: ["Adding files", "blue"], processing: ["Reading files", "blue"],
  waiting_on_owner: ["Waiting on owner", "amber"], staff_review: ["Our review", "amber"], handover: ["Handover", "amber"], ready: ["Ready to start", "green"],
  active: ["Managing", "green"], paused: ["Paused", "grey"], cancelled: ["Cancelled", "grey"], declined: ["Declined", "grey"],
};

export const OWNER_STEP_TITLES = ["Sign your agreement", "Add your files", "We check your files", "Fill the gaps", "We review the property", "We arrange the handover", "Management starts"];
const STEP_OF: Record<string, number> = { draft: 1, awaiting_signatures: 1, collecting_files: 2, processing: 3, waiting_on_owner: 4, staff_review: 5, handover: 6, ready: 6, active: 7 };
export const stepFor = (stage: string) => STEP_OF[stage] ?? 1;
