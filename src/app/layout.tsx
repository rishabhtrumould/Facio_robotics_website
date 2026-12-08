import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://faciorobotics.ai"),
  title: {
    default: "Facio Robotics",
    template: "%s · Facio Robotics",
  },
  description: "Robots with a sense of touch for dull, dirty and dangerous work.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
            <Link href="/" className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
              <span className="size-2.5 rounded-sm bg-mint" aria-hidden />
              facio
            </Link>
            <nav className="flex items-center gap-6 text-sm font-medium text-mute">
              <Link href="/physical-ai-marketplace" className="transition-colors hover:text-ink">
                Physical AI Marketplace
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-10 text-sm text-mute sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span className="font-semibold text-ink">facio</span>
            <span>Robots with a sense of touch for dull, dirty and dangerous work.</span>
            <span>© 2026 Facio Robotics</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
