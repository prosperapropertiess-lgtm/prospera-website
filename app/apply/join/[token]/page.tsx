import type { Metadata } from "next";
import { Shell, heading, MUTED } from "@/components/flow/FlowUI";
import { loadPerson } from "@/lib/application-people";
import JoinForm from "./JoinForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Your part of the application | Prospera Properties" }, robots: { index: false } };

// The private link each roommate gets: their own ID and proof of income, nothing else.
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadPerson(token);
  const closed = !data || ["approved", "rejected"].includes(data.app.status);

  if (closed || data.person.completed_at) {
    return (
      <Shell>
        <h1 className="text-3xl font-bold mb-3" style={heading}>{data?.person.completed_at ? "Got it. Thank you." : "This link isn't working"}</h1>
        <p className="text-base mb-2" style={{ color: "#333" }}>
          {data?.person.completed_at ? "We have your part. We'll review everyone together and be in touch." : data ? "This application is closed." : "The link may be incomplete. Try opening it again from your email."}
        </p>
        <p className="text-sm" style={{ color: MUTED }}>Questions? Call or text (519) 697-1227.</p>
      </Shell>
    );
  }

  return (
    <JoinForm
      token={token}
      first={data.person.name.trim().split(/\s+/)[0] || "there"}
      lead={data.app.tenant_name}
      address={data.app.properties ? `${data.app.properties.address}, ${data.app.properties.city}` : "the home"}
      rent={Number(data.app.monthly_rent)}
    />
  );
}
