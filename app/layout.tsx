import type { Metadata } from "next";
import "./style.css";
export const metadata: Metadata = {
  title: "Thirteen Vendors · Wedding workspace",
  description: "Wedding planning and vendor operations",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
