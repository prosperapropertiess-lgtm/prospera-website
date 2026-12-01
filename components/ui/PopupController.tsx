"use client";

import { usePathname } from "next/navigation";
import RentReportPopup from "./RentReportPopup";

// One pop-up across the site: the monthly London Rent Report.
// Pages that are forms or tools of their own stay quiet.
const EXCLUDED_PATHS = ["/contact", "/api", "/rent-analysis", "/admin", "/platform"];

export default function PopupController() {
  const pathname = usePathname() ?? "";
  if (EXCLUDED_PATHS.some((p) => pathname.startsWith(p))) return null;
  return <RentReportPopup source="rent-report-popup" />;
}
