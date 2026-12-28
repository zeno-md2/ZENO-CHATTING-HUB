import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZENO CHATTING HUB",
  description: "Chat. Connect. Share.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
