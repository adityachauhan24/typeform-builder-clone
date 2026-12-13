import type { Metadata } from "next";
import "./globals.css";
import "./dashboard.css";
import "./builder.css";
import "./builder-features.css";
import "./respondent.css";
import "./results.css";
import "./modal.css";
import "./management-dialog.css";
import "./preview.css";
import "./ai.css";
import "./brand-pages.css";
import "./landing-experience.css";
import "./workspace-chrome.css";
import "./workspace-ai.css";
import "./workspace-sidebar.css";
import "./dark-mode.css";

export const metadata: Metadata = {
  title: "Typeform | Forms & automation",
  description:
    "Create conversational forms, learn from responses, and bring better questions to life.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
