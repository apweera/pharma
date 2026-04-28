import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pharma AEO Scanner — AI-Agent Discoverability for Brand Sites",
  description:
    "Score how well a pharma brand website is structured for AI agent discovery: semantic clarity, schema markup, clinical claim visibility, and safety information prominence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
