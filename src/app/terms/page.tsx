import type { Metadata } from "next";
import {
  LegalList,
  LegalPage,
  LegalSection,
} from "@/components/legal/legal-page";
import JsonLd from "@/components/seo/json-ld";
import { absoluteUrl, SITE_NAME } from "@/lib/site";

const title = "Terms of Use";
const description =
  "The rules for using SnappyStrip, including account use, uploaded content, acceptable use, downloads, and service availability.";
const legalLinkClassName =
  "font-bold text-[#3D568F] underline underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))]";

export const metadata: Metadata = {
  title: `${title} | ${SITE_NAME}`,
  description,
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    type: "website",
    url: "/terms",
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

const termsJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${absoluteUrl("/terms")}#webpage`,
  url: absoluteUrl("/terms"),
  name: `${title} | ${SITE_NAME}`,
  description,
  inLanguage: "en",
  dateModified: "2026-07-29",
  isPartOf: {
    "@id": `${absoluteUrl("/")}#website`,
  },
};

export default function TermsPage() {
  return (
    <>
      <JsonLd data={termsJsonLd} />
      <LegalPage
        activePage="terms"
        title={title}
        summary="These Terms explain the rules for using SnappyStrip and your responsibilities when creating, saving, downloading, or sending content."
        updatedAt="2026-07-29"
      >
        <LegalSection id="acceptance" title="1. Accepting these Terms">
          <p>
            By using SnappyStrip, you agree to these Terms and the Privacy
            Policy. If you do not agree, do not use the service.
          </p>
          <p>
            If you use SnappyStrip for another person or organization, you
            confirm that you can accept these Terms for them.
          </p>
        </LegalSection>

        <LegalSection id="eligibility" title="2. Who may use SnappyStrip">
          <p>
            You must be able to make a valid agreement under the law that applies
            to you. Otherwise, use SnappyStrip only with a parent or guardian&apos;s
            permission and supervision. The service is for a general audience
            and is not directed to children under 13.
          </p>
        </LegalSection>

        <LegalSection id="service" title="3. What SnappyStrip provides">
          <p>
            SnappyStrip lets you capture or upload photos, design photo strips,
            create optional videos, save eligible designs, and download or send
            results. Some features need device permission, browser support, an
            internet connection, an account, temporary storage, or third-party
            delivery. Results may vary by device and browser.
          </p>
        </LegalSection>

        <LegalSection id="accounts" title="4. Accounts and access">
          <LegalList>
            <li>Keep your email account, device, and signed-in session secure.</li>
            <li>Give accurate information when signing in or asking for help.</li>
            <li>Do not access another person&apos;s account, files, collection, or links without permission.</li>
            <li>Sign out after using a shared device.</li>
          </LegalList>
          <p>
            We may limit, suspend, or end access to protect users, enforce these
            Terms, follow the law, or maintain the service.
          </p>
        </LegalSection>

        <LegalSection id="content" title="5. Your content">
          <p>
            You keep ownership of the photos, videos, designs, text, and other
            content you provide. These Terms do not transfer ownership to us.
          </p>
          <p>
            You give SnappyStrip a limited, non-exclusive license to host, copy,
            process, change, send, and display your content only to provide,
            secure, fix, and maintain the features you use.
          </p>
          <p>
            This license ends when your content leaves our active systems.
            Limited copies may remain briefly in backups, security logs, or
            legally required records.
          </p>
          <p>
            You must own your content or have permission to use it. This includes
            permission from people shown where the law requires it.
          </p>
        </LegalSection>

        <LegalSection id="acceptable-use" title="6. Acceptable use">
          <p>Do not use SnappyStrip to:</p>
          <LegalList>
            <li>Create or share unlawful, abusive, threatening, exploitative, or intentionally harmful content.</li>
            <li>Violate copyright, trademark, privacy, publicity, or other rights.</li>
            <li>Upload malware, break security, bypass limits, or disrupt the service.</li>
            <li>Scrape or send automated or bulk requests that burden the service or avoid rate limits.</li>
            <li>Impersonate someone or use another person&apos;s account or email without permission.</li>
            <li>Use links or email for spam, harassment, or unwanted content.</li>
            <li>Upload sexual content involving minors or content that exploits or endangers a child.</li>
          </LegalList>
          <p>
            We may remove content, disable links, restrict access, or contact
            authorities when needed to stop abuse, protect safety, or follow the
            law.
          </p>
        </LegalSection>

        <LegalSection id="downloads" title="7. Downloads, QR codes, and email">
          <p>
            Download and QR links may expire, have use limits, or stop working
            when the file expires. Save important files before that happens.
          </p>
          <p>
            If you enter an email or share a link, you confirm that you may send
            the content to that person. We cannot control a file after it is
            downloaded, copied, forwarded, or delivered to another mailbox.
          </p>
        </LegalSection>

        <LegalSection id="snappystrip-rights" title="8. SnappyStrip materials">
          <p>
            SnappyStrip&apos;s software, branding, illustrations, interface art,
            mascots, and supplied templates belong to the SnappyStrip team or
            are used with permission. Unless the law allows it, do not copy,
            sell, sublicense, reverse engineer, or redistribute them.
          </p>
          <p>
            These Terms do not limit fair use, fair dealing, interoperability,
            open-source rights, or other rights that cannot be restricted.
          </p>
        </LegalSection>

        <LegalSection id="third-parties" title="9. Third-party services">
          <p>
            We use other companies for hosting, sign-in, storage, security, and
            email. Their services follow their own terms and policies. We are not
            responsible for outside sites or services you choose to use.
          </p>
        </LegalSection>

        <LegalSection id="availability" title="10. Changes and availability">
          <p>
            We may update, limit, replace, or stop features. We do not promise
            uninterrupted, error-free service, support for every device, or
            permanent storage of unfinished work. Keep copies of important files.
          </p>
        </LegalSection>

        <LegalSection id="disclaimers" title="11. Disclaimers">
          <p>
            As far as the law allows, SnappyStrip is provided &quot;as is&quot;
            and &quot;as available,&quot; without promises of uninterrupted
            operation, fitness for a particular purpose, merchantability,
            non-infringement, or permanent storage.
          </p>
          <p>
            These Terms do not remove warranties or consumer rights that the law
            says cannot be excluded.
          </p>
        </LegalSection>

        <LegalSection id="liability" title="12. Limits on liability">
          <p>
            As far as the law allows, the SnappyStrip team is not responsible
            for indirect, incidental, special, consequential, or punitive loss.
            This includes lost data, profit, opportunity, or goodwill caused by
            using or being unable to use the service.
          </p>
          <p>
            These limits do not apply to fraud, intentional misconduct, or any
            responsibility that the law does not allow us to limit.
          </p>
        </LegalSection>

        <LegalSection id="termination" title="13. Ending use">
          <p>
            You may stop using SnappyStrip at any time and delete saved strips
            from your collection. You may also contact us about an account or
            privacy request.
          </p>
          <p>
            Rules that should continue after use ends still apply, including
            ownership, disclaimers, liability limits, and responsibility for
            past conduct.
          </p>
        </LegalSection>

        <LegalSection id="law" title="14. Applicable law">
          <p>
            These Terms do not limit mandatory consumer or privacy rights where
            you live. A dispute must be handled under applicable law by a court
            or other forum with lawful authority.
          </p>
        </LegalSection>

        <LegalSection id="changes" title="15. Changes to these Terms">
          <p>
            We may update these Terms when the service or law changes. The date
            above shows the latest version. We will give appropriate notice of
            material changes. Where the law allows, using SnappyStrip after new
            Terms take effect means you accept them.
          </p>
        </LegalSection>

        <LegalSection id="contact" title="16. Contact">
          <p>
            Questions about these Terms can be sent to{" "}
            <a
              href="mailto:snappystrip08@gmail.com?subject=SnappyStrip%20Terms%20Question"
              className={legalLinkClassName}
            >
              snappystrip08@gmail.com
            </a>
            .
          </p>
        </LegalSection>
      </LegalPage>
    </>
  );
}
