import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Quicksand } from "next/font/google";
import ImageDragGuard from "@/components/ui/image-drag-guard";
import OAuthRedirectHandler from "@/components/ui/oauth-redirect-handler";
import VercelAnalytics from "@/components/analytics/vercel-analytics";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const happySchool = localFont({
  src: "./fonts/HappySchool.ttf",
  variable: "--font-happy-school",
  display: "swap",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  variable: "--font-quicksand",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: SITE_NAME,
  description: SITE_DESCRIPTION,

  applicationName: SITE_NAME,

  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "SnappyStrip — Your Photos, Your Strip",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "Create personalized photo strips with SnappyStrip",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "SnappyStrip — Your Photos, Your Strip",
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image.png"],
  },

  category: "photography",

  robots: {
    index: false,
    follow: false,
  },

};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FABAC8",
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${happySchool.variable} ${quicksand.variable}`}
      suppressHydrationWarning
    >
      <body className="font-quicksand" suppressHydrationWarning>
        <ImageDragGuard />
        <OAuthRedirectHandler />
        {children}
        <VercelAnalytics />
      </body>
    </html>
  );
}
