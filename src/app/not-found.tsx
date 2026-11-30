import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import Navbar from "@/components/ui/navbar";
import TabletNavbar from "@/components/ui/tablet-navbar";
import LargeNavbar from "@/components/ui/large-navbar";
import Footer from "@/components/ui/footer";
import DesktopFooter from "@/components/ui/footer-desktop";
import ActionButton from "@/components/ui/action-button";
import PageBackground from "@/components/ui/page-background";

const stripedBackground = {
  mobile: {
    "--stripe-width": "calc(33/412*100vw)",
    "--stripe-gap": "calc(16/412*100vw)",
    backgroundImage:
      "linear-gradient(to right, #dce3f6 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
    backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
    backgroundRepeat: "repeat",
    backgroundPosition: "-1rem 0",
  } as CSSProperties,
  tablet: {
    "--stripe-width": "calc(33/834*100vw)",
    "--stripe-gap": "calc(16/834*100vw)",
    backgroundImage:
      "linear-gradient(to right, #dce3f6 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
    backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
    backgroundRepeat: "repeat",
    backgroundPosition: "-1rem 0",
  } as CSSProperties,
  desktop: {
    "--stripe-width": "calc(64/1440*var(--dw))",
    "--stripe-gap": "calc(32/1440*var(--dw))",
    backgroundImage:
      "linear-gradient(to right, #dce3f6 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
    backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
    backgroundRepeat: "repeat",
    backgroundPosition: "-2rem 0",
  } as CSSProperties,
};

export default function NotFound() {
  return (
    <>
      <div className="block md:hidden">
        <Navbar className="md:hidden z-50" />
        <main
          className="flex min-h-screen flex-col items-center bg-[#e7ebff]"
          style={stripedBackground.mobile}
        >
          <NotFoundContent />
          <Footer className="z-0" />
        </main>
      </div>
      <div className="hidden md:block lg:hidden">
        <TabletNavbar />
        <main
          className="flex min-h-screen flex-col items-center bg-[#e7ebff]"
          style={stripedBackground.tablet}
        >
          <NotFoundContent />
          <Footer className="z-0" />
        </main>
      </div>
      <div className="hidden lg:block max-w-[1920px] mx-auto relative">
        <PageBackground variant="blue" />
                <LargeNavbar />
        <main
          className="flex min-h-screen flex-col items-center overflow-x-hidden bg-[#e7ebff]"
          style={stripedBackground.desktop}
        >
          <NotFoundContent />
          <DesktopFooter className="z-0" />
        </main>
      </div>
    </>
  );
}

function NotFoundContent() {
  return (
    <section className="relative flex w-full flex-1 items-center justify-center overflow-hidden px-[calc(20/412*100vw)] py-[calc(48/412*100vw)] md:px-[calc(48/834*100vw)] md:py-[calc(72/834*100vw)] lg:px-[calc(80/1440*var(--dw))] lg:py-[calc(78/1440*var(--dw))]">
      <div className="relative z-10 flex w-full max-w-[calc(372/412*100vw)] flex-col items-center gap-[calc(22/412*100vw)] rounded-[calc(8/412*100vw)] border border-[#3D3538] bg-[#FDFDF5] px-[calc(20/412*100vw)] py-[calc(28/412*100vw)] text-center shadow-[0px_4px_12px_rgba(0,0,0,0.18)] md:max-w-[calc(650/834*100vw)] md:gap-[calc(28/834*100vw)] md:rounded-[calc(8/834*100vw)] md:px-[calc(48/834*100vw)] md:py-[calc(42/834*100vw)] lg:max-w-[calc(860/1440*var(--dw))] lg:flex-row lg:gap-[calc(44/1440*var(--dw))] lg:rounded-[calc(8/1440*var(--dw))] lg:px-[calc(56/1440*var(--dw))] lg:py-[calc(48/1440*var(--dw))] lg:text-left">
        <div className="relative flex shrink-0 items-center justify-center">
          <div className="absolute h-[calc(146/412*100vw)] w-[calc(146/412*100vw)] rounded-full bg-[#F2DDDC] md:h-[calc(214/834*100vw)] md:w-[calc(214/834*100vw)] lg:h-[calc(260/1440*var(--dw))] lg:w-[calc(260/1440*var(--dw))]" />
          <Image
            src="/ui/snappy-sad.webp"
            alt="SnappyStrip mascot"
            width={500}
            height={500}
            priority
            className="relative h-auto w-[calc(136/412*100vw)] md:w-[calc(196/834*100vw)] lg:w-[calc(236/1440*var(--dw))]"
          />
        </div>

        <div className="flex min-w-0 flex-col items-center gap-[calc(16/412*100vw)] md:gap-[calc(18/834*100vw)] lg:items-start lg:gap-[calc(20/1440*var(--dw))]">
          <div className="flex flex-col items-center gap-[calc(8/412*100vw)] md:gap-[calc(10/834*100vw)] lg:items-start lg:gap-[calc(10/1440*var(--dw))]">
            <p className="font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] tracking-tight text-[#D67590] md:text-[calc(18/834*100vw)] md:leading-[calc(20/834*100vw)] lg:text-[calc(18/1440*var(--dw))] lg:leading-[calc(20/1440*var(--dw))]">
              404
            </p>
            <h1 className="font-happy text-[calc(38/412*100vw)] font-normal leading-[calc(42/412*100vw)] text-[#3D568F] [-webkit-text-stroke:calc(1/412*100vw)_#3D3538] md:text-[calc(64/834*100vw)] md:leading-[calc(68/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#3D3538] lg:text-[calc(72/1440*var(--dw))] lg:leading-[calc(76/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#3D3538]">
              Page got snapped away
            </h1>
            <p className="max-w-[calc(302/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(20/412*100vw)] tracking-tight text-[#4F4448] md:max-w-[calc(478/834*100vw)] md:text-[calc(18/834*100vw)] md:leading-[calc(24/834*100vw)] lg:max-w-[calc(486/1440*var(--dw))] lg:text-[calc(18/1440*var(--dw))] lg:leading-[calc(24/1440*var(--dw))]">
              The strip you are looking for is not here. Head back home or open your saved collection.
            </p>
          </div>

          <div className="flex w-full flex-col items-center gap-[calc(12/412*100vw)] md:w-auto md:flex-row md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
            <Link href="/" className="block">
              <ActionButton
                width="w-[calc(246/412*100vw)] md:w-[calc(246/834*100vw)] lg:w-[calc(220/1440*var(--dw))]"
                height="h-[calc(48/412*100vw)] md:h-[calc(54/834*100vw)] lg:h-[calc(54/1440*var(--dw))]"
                color="bg-[#3D568F]"
              >
                <span className="font-happy text-[calc(20/412*100vw)] font-normal leading-[calc(24/412*100vw)] text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:text-[calc(24/834*100vw)] md:leading-[calc(28/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:text-[calc(24/1440*var(--dw))] lg:leading-[calc(28/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                  Back Home
                </span>
              </ActionButton>
            </Link>
            <Link href="/collection" className="block">
              <ActionButton
                width="w-[calc(246/412*100vw)] md:w-[calc(246/834*100vw)] lg:w-[calc(220/1440*var(--dw))]"
                height="h-[calc(48/412*100vw)] md:h-[calc(54/834*100vw)] lg:h-[calc(54/1440*var(--dw))]"
                color="bg-[#3D568F]"
              >
                <span className="font-happy text-[calc(20/412*100vw)] font-normal leading-[calc(24/412*100vw)] text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:text-[calc(24/834*100vw)] md:leading-[calc(28/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:text-[calc(24/1440*var(--dw))] lg:leading-[calc(28/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                  Collection
                </span>
              </ActionButton>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
