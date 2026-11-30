import type { Metadata } from "next";
import { Suspense } from "react";
import { ToolShell } from "../_ui";
import RentalCost from "./RentalCost";

export const metadata: Metadata = {
  title: { absolute: "Rental cost calculator: what a home really costs per month | Prospera for Renters" },
  description: "Add up rent, hydro, heat, water, internet, parking and insurance to see the real monthly cost of a rental in Ontario. Free, no sign-up.",
};

export default function Page() {
  return (
    <ToolShell title="What will this home really cost?" sub="Rent is only part of it. Add hydro, heat, water, internet and the rest to see your real monthly number. No sign-up.">
      <Suspense><RentalCost /></Suspense>
    </ToolShell>
  );
}
