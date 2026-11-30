"use client";

import {
  Analytics,
  type BeforeSendEvent,
} from "@vercel/analytics/next";

const isSensitivePath = (pathname: string) =>
  pathname === "/auth/callback"
  || pathname === "/d"
  || pathname.startsWith("/d/")
  || pathname === "/print"
  || pathname.startsWith("/print/");

const filterAnalyticsEvent = (event: BeforeSendEvent) => {
  try {
    const url = new URL(event.url, window.location.origin);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    if (isSensitivePath(url.pathname)) {
      return null;
    }

    return {
      ...event,
      url: `${url.origin}${url.pathname}`,
    };
  } catch {
    return null;
  }
};

export default function VercelAnalytics() {
  return <Analytics beforeSend={filterAnalyticsEvent} />;
}
