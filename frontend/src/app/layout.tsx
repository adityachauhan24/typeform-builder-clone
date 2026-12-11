import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formflow — forms that feel like a conversation",
  description: "Build thoughtful forms and turn every response into a conversation.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
