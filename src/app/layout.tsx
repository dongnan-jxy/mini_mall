import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import ShoppingAssistant from "@/components/assistant/ShoppingAssistant";
import Header from "@/components/shop/Header";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Mini Mall",
  description: "微型电商示例项目",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Header user={user} />
        <main className="flex-1">{children}</main>
        {/* 用用户 ID 作为 key：登出或换账号时组件重挂载，清空上一个用户的对话 */}
        <ShoppingAssistant key={user?.id ?? "guest"} />
      </body>
    </html>
  );
}
