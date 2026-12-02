import { redirect } from "next/navigation";

// The leasing numbers live on Admin → Properties (homes left, numbers right).
export default function LeasingRedirect() {
  redirect("/admin/properties");
}
