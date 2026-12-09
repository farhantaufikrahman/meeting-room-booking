import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { GlassFX, SpaceBackdrop } from "@/components/GlassFX";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Bookr", template: "%s · Bookr" },
  description: "Find, book, and manage meeting rooms.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full">
        <SpaceBackdrop />
        <GlassFX />
        {children}
      </body>
    </html>
  );
}
