import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const outfit = localFont({
  src: "./fonts/outfit-variable.woff2",
  weight: "500 700",
  variable: "--font-display",
  display: "swap",
});

const dmSans = localFont({
  src: "./fonts/dm-sans-variable.woff2",
  weight: "400 700",
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-mono-600.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Logic Detective",
  description:
    "Sistema experto académico basado en SWI-Prolog, FastAPI y PostgreSQL.",
  icons: {
    icon: "/images/logo_blanco.png",
    shortcut: "/images/logo_blanco.png",
    apple: "/images/logo_blanco.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${dmSans.variable} ${outfit.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-[#F4F8F9] font-sans text-[#071A21] antialiased">
        {children}
      </body>
    </html>
  );
}
