import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/ui/Navbar";
import { BottomNav } from "@/components/ui/BottomNav";
import { Toast } from "@/components/ui/Toast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const heading = Inter({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["700", "800", "900"],
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Fantasy Fight League",
  description:
    "Draft MMA fighters, score real fights, battle in the Octagon. The fantasy league for fight fans.",
  keywords: ["MMA", "fantasy", "UFC", "draft", "fight league"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${heading.variable} ${mono.variable}`}
    >
      <body className="bg-arena-bg text-arena-text font-body min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
        <BottomNav />
        <Toast />
      </body>
    </html>
  );
}
