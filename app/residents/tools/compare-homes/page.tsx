import type { Metadata } from "next";
import { ToolShell } from "../_ui";
import CompareHomes from "./CompareHomes";

export const metadata: Metadata = {
  title: { absolute: "Compare rentals side by side: real monthly cost | Prospera for Renters" },
  description: "Lower rent isn't always cheaper. Compare up to three homes with utilities, parking and insurance included. Free, no sign-up.",
};

export default function Page() {
  return (
    <ToolShell title="Which home actually costs less?" sub="Lower rent isn't always cheaper once you add utilities, parking and the rest. Compare up to three homes side by side.">
      <CompareHomes />
    </ToolShell>
  );
}
