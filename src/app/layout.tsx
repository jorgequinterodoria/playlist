import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

function metadataBaseUrl() {
  const raw = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

const description = "Pide canciones y vota por la siguiente en sonar. Sin apps, directo desde el QR del evento.";

export const metadata: Metadata = {
  metadataBase: metadataBaseUrl(),
  applicationName: "RequestLive",
  title: "RequestLive — La música de tu evento",
  description,
  openGraph: {
    title: "RequestLive — La música de tu evento",
    description,
    type: "website",
    siteName: "RequestLive",
    locale: "es_ES",
  },
  twitter: {
    card: "summary_large_image",
    title: "RequestLive — La música de tu evento",
    description,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
