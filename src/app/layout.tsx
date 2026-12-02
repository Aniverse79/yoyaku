import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "Yoyaku — かんたん日程調整",
  description:
    "ログイン不要・URL共有だけでかんたんに日程を決められる出欠調整ツール",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <I18nProvider>
          <Header />
          <main className="flex-1">{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
