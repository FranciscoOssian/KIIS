import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ChatProvider } from "@/contexts/ChatContext";
import { ConfigProvider } from "@/contexts/ConfigContext";
import ChatSidebar from "@/components/chat/ChatSidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KIIS Chat",
  description: "Knot Intelligent Investment System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ChatProvider>
          <ConfigProvider>
            <div className="flex h-screen overflow-hidden">
              <ChatSidebar />
              <main className="flex-1 min-w-0 flex flex-col overflow-hidden">{children}</main>
            </div>
          </ConfigProvider>
        </ChatProvider>
      </body>
    </html>
  );
}
