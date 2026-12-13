import type { Metadata } from "next";
import { DM_Sans, IBM_Plex_Mono, Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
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
