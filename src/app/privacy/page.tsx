import type { Metadata } from "next";
import LegalAccordion from "@/components/legal/legal-accordion";
import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/components/legal/legal-page";
import JsonLd from "@/components/seo/json-ld";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

const title = "Privacy Policy";
const description =
  "How SnappyStrip handles photos, custom designs, account information, email delivery data, browser storage, analytics, and temporary media.";
const legalLinkClassName =
  "font-bold text-[#3D568F] underline underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))]";
const retentionItems = [
  {
    label: "Browser working photos and videos",
    content:
      "Kept in browser memory while you work. They are cleared when SnappyStrip resets them, their temporary browser links are revoked, or the session ends.",
  },
  {
    label: "Temporary generated images and videos",
    content:
      "Expire after 12 hours and are then removed by the cleanup process.",
  },
  {
    label: "Signed upload/download URLs",
    content:
      "Signed storage URLs expire after about 10 minutes. Download pages remain available for up to 12 hours, subject to the underlying media expiration and download-use limits.",
  },
  {
    label: "Email job records",
    content:
      "Deleted after 12 hours. The sent email may remain with the recipient and email provider.",
  },
  {
    label: "Anonymous creator-session cookie",
    content: "Expires after 24 hours.",
  },
  {
    label: "Security rate-limit records",
    content:
      "Stored as hashed identifiers for security windows of up to 24 hours, then cleared through maintenance.",
  },
  {
    label: "Saved account strips and custom designs",
    content:
      "Kept until you delete the strip or make a valid account or privacy deletion request. Deleting a strip also removes a custom design used only by that strip.",
  },
  {
    label: "Authentication account data",
    content:
      "Kept while your account is active and as needed to handle account or privacy requests.",
  },
];

export const metadata: Metadata = {
  title: `${title} | ${SITE_NAME}`,
  description,
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "website",
    url: "/privacy",
    siteName: SITE_NAME,
    title: `${title} | ${SITE_NAME}`,
    description,
    images: ["/opengraph-image.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} | ${SITE_NAME}`,
    description,
    images: ["/opengraph-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const privacyJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${absoluteUrl("/privacy")}#webpage`,
  url: absoluteUrl("/privacy"),
  name: `${title} | ${SITE_NAME}`,
  description,
  inLanguage: "en",
  dateModified: "2026-08-16",
  isPartOf: {
    "@id": `${absoluteUrl("/")}#website`,
  },
};

export default function PrivacyPage() {
  return (
    <>
      <JsonLd data={privacyJsonLd} />
      <LegalPage
        activePage="privacy"
        title={title}
        summary="This policy explains what SnappyStrip collects, why we use it, how long we keep it, and the choices you have."
        updatedAt="2026-08-16"
      >
        <LegalSection id="scope" title="1. Who this policy covers">
          <p>
            This policy covers the SnappyStrip website, photo booth, editing
            tools, accounts, saved collections, download and QR links, and email
            delivery.
          </p>
          <p>
            The SnappyStrip team operates the service. For privacy questions or
            requests, email{" "}
            <a
              href="mailto:snappystrip08@gmail.com"
              className={legalLinkClassName}
            >
              snappystrip08@gmail.com
            </a>
            .
          </p>
        </LegalSection>

        <LegalSection id="information" title="2. Information we handle">
          <p>
            Most information comes from you, your browser or device, and the
            sign-in or email providers used for a feature you choose.
          </p>
          <LegalList>
            <li>
              <strong>Photos and videos.</strong> Camera photos, uploaded images,
              finished photo strips, and optional videos.
            </li>
            <li>
              <strong>Designs and settings.</strong> Uploaded designs, colors,
              filters, frames, layouts, strip names, and encrypted saved-strip
              settings.
            </li>
            <li>
              <strong>Account data.</strong> If you sign in, our authentication
              provider handles your email, account ID, session, and login data.
            </li>
            <li>
              <strong>Email delivery data.</strong> The recipient address, a
              hashed copy used to prevent abuse, delivery status, provider
              message ID, and limited error details if delivery fails.
            </li>
            <li>
              <strong>Technical and security data.</strong> IP-based security
              signals, hashed session IDs, timestamps, asset IDs, file type and
              size, and request or error logs.
            </li>
            <li>
              <strong>Browser data.</strong> Cookies, local and session storage,
              and temporary object URLs used for workflow state, guest designs,
              sign-in, security limits, and navigation.
            </li>
            <li>
              <strong>Anonymous usage analytics.</strong> Vercel Web Analytics
              provides aggregated page-view information such as page path,
              referrer, approximate region, device type, operating system, and
              browser. SnappyStrip removes query strings and excludes signed
              download, print-job, and authentication-callback paths before an
              analytics event is sent.
            </li>
          </LegalList>
        </LegalSection>

        <LegalSection id="media" title="3. How photos and media are processed">
          <p>
            Photos are usually processed in your browser while you create a
            strip. We do not place your uploads in a public gallery.
          </p>
          <p>
            Email, QR or download links, videos, and account-saved designs may
            require private server storage. Access uses session checks and
            signed links that expire.
          </p>
          <p>
            A recipient you choose may receive a file or link. After delivery,
            the recipient and their provider control any further storage or
            sharing.
          </p>
        </LegalSection>

        <LegalSection id="purposes" title="4. Why we use information">
          <LegalList>
            <li>Run the camera, upload, editing, saving, download, QR, and email features.</li>
            <li>Sign users in and connect saved collections to the correct account.</li>
            <li>Create and deliver requested files and links.</li>
            <li>Prevent spam, abuse, link misuse, and unauthorized access.</li>
            <li>Understand anonymous site traffic and improve the service.</li>
            <li>Fix problems, keep the service available, and answer requests.</li>
          </LegalList>
          <p>
            Where required, our legal bases are providing the service you ask
            for, keeping it secure and reliable, your consent for permissions
            such as camera access, and complying with law.
          </p>
          <p>
            We do not use personal information to make automated decisions that
            have legal or similarly important effects on you.
          </p>
        </LegalSection>

        <LegalSection id="retention" title="5. Retention and deletion">
          <p>
            Our current retention periods are below. Restricted backups or logs
            may keep limited data longer when needed for security, recovery, or
            legal compliance.
          </p>
          <LegalAccordion items={retentionItems} />
        </LegalSection>

        <LegalSection id="sharing" title="6. Service providers and disclosure">
          <p>
            We use Supabase for authentication and databases, Cloudflare R2 for
            private media storage, Vercel for hosting, request security, and
            anonymous Web Analytics, and an SMTP provider for email. They
            process data for us under their own terms and privacy policies.
          </p>
          <p>
            We may disclose data when law requires it, to protect people or the
            service, to investigate abuse, or during a lawful business transfer.
          </p>
          <p>
            We do not sell personal information or use it for cross-context
            behavioral advertising.
          </p>
        </LegalSection>

        <LegalSection id="cookies" title="7. Cookies and browser controls">
          <p>
            Sign-in cookies keep you connected to your account. An HTTP-only
            creator cookie links anonymous uploads to the browser that made
            them. Browser storage also keeps temporary workflow and security
            state.
          </p>
          <p>
            Vercel Web Analytics does not use analytics cookies. It provides
            aggregated traffic statistics using a short-lived hash derived from
            the request, which Vercel resets daily.
          </p>
          <p>
            You can clear or block this data in your browser, but this may sign
            you out, remove guest designs, or end unfinished work. You can also
            remove camera access in your browser or device settings.
          </p>
        </LegalSection>

        <LegalSection id="rights" title="8. Your choices and privacy rights">
          <LegalList>
            <li>Delete saved strips from your collection.</li>
            <li>Clear browser storage or remove camera permission.</li>
            <li>Ask for access to or correction of your personal information.</li>
            <li>Ask us to delete, restrict, or provide a portable copy of your data where the law allows.</li>
            <li>Object to certain processing or withdraw consent where applicable.</li>
            <li>Complain to your local data-protection authority.</li>
          </LegalList>
          <p>
            Send requests to{" "}
            <a
              href="mailto:snappystrip08@gmail.com?subject=SnappyStrip%20Privacy%20Request"
              className={legalLinkClassName}
            >
              snappystrip08@gmail.com
            </a>
            . We may verify your identity or authority first. We will not
            discriminate against you for using an applicable privacy right.
          </p>
        </LegalSection>

        <LegalSection id="international" title="9. International processing">
          <p>
            We and our providers may process data in other countries, where
            privacy laws may differ. Required legal safeguards apply to
            international transfers.
          </p>
        </LegalSection>

        <LegalSection id="security" title="10. Security">
          <p>
            We use HTTPS, private storage, short-lived signed links, hashed
            security IDs, encrypted saved-strip settings, access controls, and
            rate limits. No service is completely secure, so only upload content
            you want SnappyStrip to process or send to your chosen recipient.
          </p>
        </LegalSection>

        <LegalSection id="children" title="11. Children">
          <p>
            SnappyStrip is for a general audience and is not directed to children
            under 13. Anyone too young to consent where they live may use it only
            with a parent or guardian&apos;s permission and supervision.
          </p>
          <p>
            Contact us if you think a child shared personal information without
            proper permission. We will review it and delete it where required.
          </p>
        </LegalSection>

        <LegalSection id="changes" title="12. Changes to this policy">
          <p>
            We may update this policy when the service, providers, or law
            changes. The date above shows the latest version. We will give
            appropriate notice of material changes.
          </p>
        </LegalSection>
      </LegalPage>
    </>
  );
}
