import type { Metadata } from "next";
import { HomeCard, PageHead, getHomes } from "../_components/shared";
import SavedList from "./SavedList";

export const metadata: Metadata = { title: { absolute: "Saved homes | Prospera Residents" }, robots: { index: false } };
export const revalidate = 300;

export default async function SavedPage() {
  const homes = await getHomes();
  return (
    <>
      <PageHead title="Your saved homes" sub="Saved on this device. Compare them side by side, then request a viewing." />
      <section className="px-5 sm:px-8 py-10 sm:py-12">
        <div className="max-w-6xl mx-auto">
          <SavedList cards={homes.map((h) => ({ id: h.id, node: <HomeCard h={h} /> }))} />
        </div>
      </section>
    </>
  );
}
