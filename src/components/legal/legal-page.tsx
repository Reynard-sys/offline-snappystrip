import Link from "next/link";
import type { ReactNode } from "react";
import DefaultButton from "@/components/ui/default-button";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";

const contactEmail = "snappystrip08@gmail.com";

type LegalPageProps = {
  activePage: "privacy" | "terms";
  title: string;
  summary: string;
  updatedAt: string;
  children: ReactNode;
};

export function LegalPage({
  activePage,
  title,
  summary,
  updatedAt,
  children,
}: LegalPageProps) {
  return (
    <>
      <ResponsiveNavbar />
      <div
        className="min-h-screen bg-[#e7ebff] px-[calc(16/412*100vw)] py-[calc(24/412*100vw)] text-[#3D3538] [--legal-stripe-size:calc(48/412*100vw)] [--legal-stripe-width:calc(34/412*100vw)] md:px-[calc(24/834*100vw)] md:py-[calc(36/834*100vw)] md:[--legal-stripe-size:calc(48/834*100vw)] md:[--legal-stripe-width:calc(34/834*100vw)] lg:px-[calc(32/1440*var(--dw))] lg:py-[calc(48/1440*var(--dw))] lg:[--legal-stripe-size:calc(48/1440*var(--dw))] lg:[--legal-stripe-width:calc(34/1440*var(--dw))]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #dce3f6 0 var(--legal-stripe-width), transparent var(--legal-stripe-width) 100%)",
          backgroundSize: "var(--legal-stripe-size) 100%",
          backgroundRepeat: "repeat",
        }}
      >
        <div className="mx-auto mb-[calc(16/412*100vw)] w-full md:mb-[calc(20/834*100vw)] md:w-[calc(786/834*100vw)] lg:mb-[calc(40/1440*var(--dw))] lg:w-[calc(896/1440*var(--dw))]">
          <DefaultButton
            width="w-[calc(82/412*100vw)] md:w-[calc(100/834*100vw)] lg:w-[calc(85/1440*var(--dw))]"
            height="h-[calc(35/412*100vw)] md:h-[calc(40/834*100vw)] lg:h-[calc(36/1440*var(--dw))]"
          >
            <Link
              href="/"
              aria-label="Back to SnappyStrip home"
              className="flex h-full w-full items-center justify-center gap-[calc(4/412*100vw)] md:gap-[calc(4/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]"
            >
              <span className="font-quicksand text-[calc(10/412*100vw)] font-bold leading-[calc(16/412*100vw)] tracking-tight text-[#FEF7FF] md:text-[calc(12/834*100vw)] md:leading-[calc(16/834*100vw)] lg:text-[calc(12/1440*var(--dw))] lg:leading-[calc(16/1440*var(--dw))]">
                ←
              </span>
              <span className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] tracking-wide text-[#FEF7FF] md:text-[calc(16/834*100vw)] md:leading-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] lg:leading-[calc(16/1440*var(--dw))]">
                Back
              </span>
            </Link>
          </DefaultButton>
        </div>

        <header className="mx-auto flex w-full items-center justify-between rounded-[calc(16/412*100vw)] border-[calc(1/412*100vw)] border-[#4F4448] bg-[#fdfdf5] px-[calc(20/412*100vw)] py-[calc(16/412*100vw)] md:w-[calc(786/834*100vw)] md:rounded-[calc(16/834*100vw)] md:border-[calc(1/834*100vw)] md:px-[calc(20/834*100vw)] md:py-[calc(16/834*100vw)] lg:w-[calc(896/1440*var(--dw))] lg:rounded-[calc(16/1440*var(--dw))] lg:border-[calc(1/1440*var(--dw))] lg:px-[calc(20/1440*var(--dw))] lg:py-[calc(16/1440*var(--dw))]">
          <Link
            href="/"
            className="font-happy text-[calc(24/412*100vw)] text-[#3D568F] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))]"
          >
            SnappyStrip
          </Link>
          <nav
            aria-label="Legal pages"
            className="flex items-center gap-[calc(16/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] md:gap-[calc(16/834*100vw)] md:text-[calc(14/834*100vw)] lg:gap-[calc(16/1440*var(--dw))] lg:text-[calc(14/1440*var(--dw))]"
          >
            <Link
              href="/privacy"
              aria-current={activePage === "privacy" ? "page" : undefined}
              className={`underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))] ${activePage === "privacy" ? "underline" : "hover:underline"}`}
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              aria-current={activePage === "terms" ? "page" : undefined}
              className={`underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))] ${activePage === "terms" ? "underline" : "hover:underline"}`}
            >
              Terms
            </Link>
          </nav>
        </header>

        <main className="mx-auto w-full py-[calc(32/412*100vw)] md:w-[calc(786/834*100vw)] md:py-[calc(48/834*100vw)] lg:w-[calc(896/1440*var(--dw))] lg:py-[calc(48/1440*var(--dw))] mt-[calc(-8/412*100vw)] md:mt-[calc(-24/834*100vw)] lg:mt-[calc(-24/1440*var(--dw))]">
          <article className="rounded-[calc(24/412*100vw)] border-[calc(1/412*100vw)] border-[#4F4448] bg-[#fdfdf5] px-[calc(24/412*100vw)] py-[calc(32/412*100vw)] md:rounded-[calc(24/834*100vw)] md:border-[calc(1/834*100vw)] md:px-[calc(40/834*100vw)] md:py-[calc(48/834*100vw)] lg:rounded-[calc(24/1440*var(--dw))] lg:border-[calc(1/1440*var(--dw))] lg:px-[calc(40/1440*var(--dw))] lg:py-[calc(48/1440*var(--dw))]">
            <header className="border-b-[calc(1/412*100vw)] border-[#d8ced1] pb-[calc(32/412*100vw)] md:border-b-[calc(1/834*100vw)] md:pb-[calc(32/834*100vw)] lg:border-b-[calc(1/1440*var(--dw))] lg:pb-[calc(32/1440*var(--dw))]">
              <h1 className="font-happy text-[calc(36/412*100vw)] leading-[calc(43/412*100vw)] text-[#3D568F] md:text-[calc(48/834*100vw)] md:leading-[calc(58/834*100vw)] lg:text-[calc(48/1440*var(--dw))] lg:leading-[calc(58/1440*var(--dw))]">
                {title}
              </h1>
              <p className="mt-[calc(16/412*100vw)] font-quicksand text-[calc(16/412*100vw)] font-semibold leading-[calc(28/412*100vw)] text-[#4F4448] md:mt-[calc(16/834*100vw)] md:max-w-[calc(700/834*100vw)] md:text-[calc(16/834*100vw)] md:leading-[calc(28/834*100vw)] lg:mt-[calc(16/1440*var(--dw))] lg:max-w-[calc(768/1440*var(--dw))] lg:text-[calc(16/1440*var(--dw))] lg:leading-[calc(28/1440*var(--dw))]">
                {summary}
              </p>
              <p className="mt-[calc(16/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold text-[#7A6870] md:mt-[calc(16/834*100vw)] md:text-[calc(14/834*100vw)] lg:mt-[calc(16/1440*var(--dw))] lg:text-[calc(14/1440*var(--dw))]">
                Last updated:{" "}
                <time dateTime={updatedAt}>
                  July 29, 2026
                </time>
              </p>
            </header>

            <div className="mt-[calc(32/412*100vw)] space-y-[calc(40/412*100vw)] md:mt-[calc(32/834*100vw)] md:space-y-[calc(40/834*100vw)] lg:mt-[calc(32/1440*var(--dw))] lg:space-y-[calc(40/1440*var(--dw))]">
              {children}
            </div>

            <footer className="mt-[calc(48/412*100vw)] border-t-[calc(1/412*100vw)] border-[#d8ced1] pt-[calc(24/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-semibold leading-[calc(24/412*100vw)] text-[#4F4448] md:mt-[calc(48/834*100vw)] md:border-t-[calc(1/834*100vw)] md:pt-[calc(24/834*100vw)] md:text-[calc(14/834*100vw)] md:leading-[calc(24/834*100vw)] lg:mt-[calc(48/1440*var(--dw))] lg:border-t-[calc(1/1440*var(--dw))] lg:pt-[calc(24/1440*var(--dw))] lg:text-[calc(14/1440*var(--dw))] lg:leading-[calc(24/1440*var(--dw))]">
              <p>
                Questions or privacy requests can be sent to{" "}
                <a
                  href={`mailto:${contactEmail}`}
                  className="font-bold text-[#3D568F] underline underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))]"
                >
                  {contactEmail}
                </a>
                .
              </p>
              <p className="mt-[calc(12/412*100vw)] md:mt-[calc(12/834*100vw)] lg:mt-[calc(12/1440*var(--dw))]">
                <Link
                  href="/"
                  className="font-bold text-[#3D568F] underline underline-offset-[calc(4/412*100vw)] md:underline-offset-[calc(4/834*100vw)] lg:underline-offset-[calc(4/1440*var(--dw))]"
                >
                  Return to SnappyStrip
                </Link>
              </p>
            </footer>
          </article>
        </main>
      </div>
    </>
  );
}

type LegalSectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export function LegalSection({
  id,
  title,
  children,
}: LegalSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`}>
      <h2
        id={`${id}-heading`}
        className="font-happy text-[calc(24/412*100vw)] leading-[calc(32/412*100vw)] text-[#3D568F] md:text-[calc(30/834*100vw)] md:leading-[calc(36/834*100vw)] lg:text-[calc(30/1440*var(--dw))] lg:leading-[calc(36/1440*var(--dw))]"
      >
        {title}
      </h2>
      <div className="mt-[calc(12/412*100vw)] space-y-[calc(16/412*100vw)] font-quicksand text-[calc(15/412*100vw)] font-medium leading-[calc(28/412*100vw)] text-[#4F4448] md:mt-[calc(12/834*100vw)] md:space-y-[calc(16/834*100vw)] md:text-[calc(16/834*100vw)] md:leading-[calc(28/834*100vw)] lg:mt-[calc(12/1440*var(--dw))] lg:space-y-[calc(16/1440*var(--dw))] lg:text-[calc(16/1440*var(--dw))] lg:leading-[calc(28/1440*var(--dw))]">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-[calc(8/412*100vw)] pl-[calc(24/412*100vw)] md:space-y-[calc(8/834*100vw)] md:pl-[calc(24/834*100vw)] lg:space-y-[calc(8/1440*var(--dw))] lg:pl-[calc(24/1440*var(--dw))]">
      {children}
    </ul>
  );
}
