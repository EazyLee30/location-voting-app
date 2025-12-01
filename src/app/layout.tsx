import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "位置投票 - Location Voting",
  description: "基于地理位置的投票应用",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className={`${inter.className} mesh-bg-light min-h-screen flex flex-col antialiased`}>
        <header className="sticky top-0 z-50 px-4 h-16 flex items-center justify-center bg-white/70 backdrop-blur-md border-b border-white/20 shadow-sm">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight text-gray-900 hover:opacity-80 transition-opacity">
            <div className="bg-gradient-to-tr from-blue-600 to-indigo-500 text-white p-1.5 rounded-lg shadow-lg shadow-blue-500/20">
                <MapPin className="w-5 h-5" />
            </div>
            <span>位置投票</span>
          </Link>
        </header>
        <main className="flex-1 w-full max-w-md mx-auto md:max-w-2xl lg:max-w-4xl p-4 md:p-8">
          {children}
        </main>
        <footer className="p-8 text-center text-xs text-gray-400 mt-auto">
          © 2025 Location Voting App
        </footer>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
