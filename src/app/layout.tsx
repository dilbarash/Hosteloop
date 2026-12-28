import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "HostelLoop — Hostel Maintenance & Accountability Portal",
  description:
    "Track hostel maintenance complaints from submission to student-verified resolution across Hostellers, Wardens, and Maintainers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F1F4F8] text-[#0F1E36] flex flex-col">
        {children}
      </body>
    </html>
  );
}
