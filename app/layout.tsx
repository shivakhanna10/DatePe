import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "DatePe | Photo Check",
  description: "A thoughtful profile photo analyzer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
