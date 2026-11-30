import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Home } from "lucide-react";

const stripedBackground = {
    mobile: {
        "--stripe-width": "calc(33/412*100vw)",
        "--stripe-gap": "calc(16/412*100vw)",
        backgroundImage:
            "linear-gradient(to right, #f9dde5 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
        backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
        backgroundRepeat: "repeat",
        backgroundPosition: "-1rem 0",
    } as CSSProperties,
    tablet: {
        "--stripe-width": "calc(33/834*100vw)",
        "--stripe-gap": "calc(16/834*100vw)",
        backgroundImage:
            "linear-gradient(to right, #f9dde5 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
        backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
        backgroundRepeat: "repeat",
        backgroundPosition: "-1rem 0",
    } as CSSProperties,
    desktop: {
        "--stripe-width": "calc(34/1440*var(--dw))",
        "--stripe-gap": "calc(16/1440*var(--dw))",
        backgroundImage:
            "linear-gradient(to right, #f9dde5 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
        backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
        backgroundRepeat: "repeat",
        backgroundPosition: "-0.67rem 0",
    } as CSSProperties,
};

export default function ExpiredDownloadPage() {
    return (
        <>
            <div className="block md:hidden">
                <main
                    className="flex min-h-dvh flex-col items-center justify-center bg-[#fbe6ee] px-[calc(30/412*100vw)] py-[calc(32/412*100vw)]"
                    style={stripedBackground.mobile}
                >
                    <ExpiredDownloadCard />
                </main>
            </div>
            <div className="hidden md:block lg:hidden">
                <main
                    className="flex min-h-dvh flex-col items-center justify-center bg-[#fbe6ee] px-[calc(64/834*100vw)] py-[calc(64/834*100vw)]"
                    style={stripedBackground.tablet}
                >
                    <ExpiredDownloadCard />
                </main>
            </div>
            <div className="hidden lg:block">
                <main
                    className="flex min-h-dvh flex-col items-center justify-center bg-[#fbe6ee] px-[calc(80/1440*var(--dw))] py-[calc(64/1440*var(--dw))]"
                    style={stripedBackground.desktop}
                >
                    <ExpiredDownloadCard />
                </main>
            </div>
        </>
    );
}

function ExpiredDownloadCard() {
    return (
        <section className="flex w-full max-w-[calc(352/412*100vw)] flex-col items-center rounded-[calc(8/412*100vw)] border border-[#3D3538] bg-[#FDFDF5] px-[calc(24/412*100vw)] py-[calc(32/412*100vw)] text-center md:max-w-[calc(600/834*100vw)] md:rounded-[calc(8/834*100vw)] md:px-[calc(48/834*100vw)] md:py-[calc(44/834*100vw)] lg:max-w-[calc(760/1440*var(--dw))] lg:rounded-[calc(8/1440*var(--dw))] lg:px-[calc(56/1440*var(--dw))] lg:py-[calc(48/1440*var(--dw))]">
            <div className="relative mt-[calc(22/412*100vw)] flex shrink-0 items-center justify-center md:mt-[calc(26/834*100vw)] lg:mt-[calc(28/1440*var(--dw))]">
                <div className="absolute h-[calc(140/412*100vw)] w-[calc(140/412*100vw)] rounded-full bg-[#F2DDDC] md:h-[calc(188/834*100vw)] md:w-[calc(188/834*100vw)] lg:h-[calc(220/1440*var(--dw))] lg:w-[calc(220/1440*var(--dw))]" />
                <Image
                    src="/ui/snappy-sad.webp"
                    alt="SnappyStrip mascot"
                    width={500}
                    height={500}
                    priority
                    className="relative h-auto w-[calc(130/412*100vw)] md:w-[calc(174/834*100vw)] lg:w-[calc(204/1440*var(--dw))]"
                />
            </div>

            <p className="mt-[calc(22/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(16/412*100vw)] tracking-tight text-[#D67590] md:mt-[calc(26/834*100vw)] md:text-[calc(18/834*100vw)] md:leading-[calc(20/834*100vw)] lg:mt-[calc(28/1440*var(--dw))] lg:text-[calc(18/1440*var(--dw))] lg:leading-[calc(20/1440*var(--dw))]">
                Download expired
            </p>
            <h1 className="mt-[calc(6/412*100vw)] font-happy text-[calc(38/412*100vw)] font-normal leading-[calc(42/412*100vw)] text-[#3D568F] [-webkit-text-stroke:calc(1/412*100vw)_#3D3538] md:mt-[calc(8/834*100vw)] md:text-[calc(64/834*100vw)] md:leading-[calc(68/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#3D3538] lg:mt-[calc(8/1440*var(--dw))] lg:text-[calc(72/1440*var(--dw))] lg:leading-[calc(76/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#3D3538]">
                Link expired
            </h1>
            <p className="mt-[calc(10/412*100vw)] max-w-[calc(294/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-bold leading-[calc(20/412*100vw)] tracking-tight text-[#4F4448] md:max-w-[calc(468/834*100vw)] md:text-[calc(18/834*100vw)] md:leading-[calc(24/834*100vw)] lg:max-w-[calc(486/1440*var(--dw))] lg:text-[calc(18/1440*var(--dw))] lg:leading-[calc(24/1440*var(--dw))]">
                This Snapstrip download is no longer available. Head home to make a fresh strip.
            </p>

            <Link
                href="/"
                className="mt-[calc(24/412*100vw)] flex h-[calc(48/412*100vw)] w-[calc(246/412*100vw)] items-center justify-center gap-[calc(10/412*100vw)] rounded-[calc(8/412*100vw)] bg-[#3D568F] font-happy text-[calc(20/412*100vw)] font-normal leading-[calc(24/412*100vw)] text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] outline outline-[calc(1/412*100vw)] outline-offset-[-1px] outline-stone-700 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:mt-[calc(28/834*100vw)] md:h-[calc(54/834*100vw)] md:w-[calc(246/834*100vw)] md:gap-[calc(12/834*100vw)] md:rounded-[calc(8/834*100vw)] md:text-[calc(24/834*100vw)] md:leading-[calc(28/834*100vw)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] md:outline-[calc(1/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:mt-[calc(32/1440*var(--dw))] lg:h-[calc(54/1440*var(--dw))] lg:w-[calc(220/1440*var(--dw))] lg:gap-[calc(12/1440*var(--dw))] lg:rounded-[calc(8/1440*var(--dw))] lg:text-[calc(24/1440*var(--dw))] lg:leading-[calc(28/1440*var(--dw))] lg:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] lg:outline-[calc(1/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
            >
                <Home
                    aria-hidden="true"
                    strokeWidth={3}
                    className="h-auto w-[calc(20/412*100vw)] text-white md:w-[calc(24/834*100vw)] lg:w-[calc(24/1440*var(--dw))]"
                />
                Back Home
            </Link>
        </section>
    );
}
