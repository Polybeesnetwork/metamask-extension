import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fixed Ringgit Costs for Public Blockchain Services — measured review and publication package",
  description: "Revised manuscript PDF, pre-submission review report, and corrected LaTeX source.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
