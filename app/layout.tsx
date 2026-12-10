import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Group Attack Trainer",
  description: "Practise Torn group attack sequencing and Distraction timing by playing all three attackers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
