import OwnerFlow from "@/components/management/OwnerFlow";

export const dynamic = "force-dynamic";

export default async function ManagementOwnerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <OwnerFlow token={token} />;
}
