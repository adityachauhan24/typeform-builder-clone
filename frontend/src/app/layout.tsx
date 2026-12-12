import type { Metadata } from "next";
import "./globals.css";
import "./dashboard.css";
import "./builder.css";
import "./respondent.css";
import "./results.css";
import "./modal.css";
import "./preview.css";
import "./ai.css";

export const metadata: Metadata = {
  title: "Typeform Builder — forms that feel like a conversation",
  description: "Build thoughtful forms and turn every response into a conversation.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
