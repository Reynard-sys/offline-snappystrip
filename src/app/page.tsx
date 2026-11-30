import type { Metadata } from "next";
import InlineScript from "@/components/ui/inline-script";
import JsonLd from "@/components/seo/json-ld";
import { getHomeJsonLd } from "@/lib/seo/schema";
import { HERO_INTRO_SKIP_STORAGE_KEY } from "@/lib/hero-intro-navigation";
import HomeAuthQueryRedirect from "@/components/auth/home-auth-query-redirect";
import LandingView from "@/features/landing/components/landing-view";

const homeDescription =
  "Create photo strips with SnappyStrip, a free online photobooth. Take or upload photos, customize layouts and designs, then download, email, or share by QR.";
const homeTitle = "Online Photobooth & Photo Strip Maker | SnappyStrip";
const homeHeading = "Free Online Photobooth & Photo Strip Maker";

export const metadata: Metadata = {
  title: homeTitle,
  description: homeDescription,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "SnappyStrip",
    title: homeTitle,
    description: homeDescription,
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
    title: homeTitle,
    description: homeDescription,
    images: ["/opengraph-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function Home() {
  return (
    <>
      <HomeAuthQueryRedirect />
      <JsonLd data={getHomeJsonLd(homeDescription)} />
      <h1 className="sr-only">{homeHeading}</h1>
      <InlineScript
        id="snapstrip-hero-intro-scroll-lock"
        html={`
(() => {
  const root = document.documentElement;
  let shouldSkipIntro = false;

  try {
    shouldSkipIntro = window.sessionStorage.getItem(${JSON.stringify(HERO_INTRO_SKIP_STORAGE_KEY)}) === "1";

    if (shouldSkipIntro) {
      window.sessionStorage.removeItem(${JSON.stringify(HERO_INTRO_SKIP_STORAGE_KEY)});
    }
  } catch {}

  if (shouldSkipIntro) {
    root.dataset.heroIntroSkipped = "true";
    root.dataset.heroIntroActive = "false";
    root.style.overflow = "";

    if (document.body) {
      document.body.style.overflow = "";
    }

    return;
  }

  delete root.dataset.heroIntroSkipped;
  root.dataset.heroIntroActive = "true";
  root.style.overflow = "hidden";

  if (document.body) {
    document.body.style.overflow = "hidden";
  }

  if (window.__snapstripHeroIntroPreventScroll) return;

  window.__snapstripHeroIntroPreventScroll = (event) => {
    if (document.documentElement.dataset.heroIntroActive === "true") {
      event.preventDefault();
    }
  };

  window.addEventListener("wheel", window.__snapstripHeroIntroPreventScroll, { passive: false });
  window.addEventListener("touchmove", window.__snapstripHeroIntroPreventScroll, { passive: false });
})();
        `}
      />
      <LandingView />
    </>
  );
}
