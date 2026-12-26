import type { Metadata } from "next";
import { COMMUTES, VIEW, districts } from "@/lib/nx/data";
import { explorerData } from "@/lib/nx/view";
import Finder from "../_c/Finder";
import { MapDefs } from "../_c/MapDefs";

export const revalidate = 900;
export const metadata: Metadata = {
  title: { absolute: "Find my neighbourhood in London, Ontario | Prospera for Renters" },
  description: "Tell us your budget, where you go every day and what matters to you. See which London districts fit, and why. No sign-up.",
  alternates: { canonical: "https://residents.prosperaproperties.co/neighbourhoods/finder" },
};

export default async function FinderPage() {
  const data = await explorerData();
  return (
    <>
      <MapDefs districts={districts()} w={VIEW.w} h={VIEW.h} />
      <section className="px-5 sm:px-8 pt-10 pb-8 sm:pt-14" style={{ backgroundColor: "#1F2F3A" }}>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "#FAF8F5", fontFamily: "var(--font-cormorant)" }}>Find my neighbourhood</h1>
          <p className="text-base sm:text-lg mt-3" style={{ color: "rgba(250,248,245,0.8)" }}>Four quick questions. Skip any you like. You&apos;ll see which areas fit and exactly why. Nothing is saved or sent anywhere.</p>
        </div>
      </section>
      <Finder districts={data.districts} rent={data.rent?.aggregates ?? null} destinations={data.destinations} commutes={COMMUTES} view={data.view} homes={data.homes.map((h) => h.district)} />
    </>
  );
}
