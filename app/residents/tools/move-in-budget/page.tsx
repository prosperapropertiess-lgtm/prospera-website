import type { Metadata } from "next";
import { ToolShell } from "../_ui";
import MoveInBudget from "./MoveInBudget";

export const metadata: Metadata = {
  title: { absolute: "Move-in cost planner: how much cash you need to move | Prospera for Renters" },
  description: "First month, last month's deposit, movers, setup and essentials. See the cash you need before move-in day. Free, no sign-up.",
};

export default function Page() {
  return (
    <ToolShell title="How much cash do you need to move?" sub="First month, last month's deposit, movers, setup and the rest. Know the number before move-in day.">
      <MoveInBudget />
    </ToolShell>
  );
}
