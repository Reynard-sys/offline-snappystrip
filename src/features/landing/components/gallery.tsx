import Image from "next/image";
import { galleryImages } from "../data";
import Marquee from "@/components/ui/marquee";

const rotations = ["rotate-[3deg]", "rotate-0", "-rotate-[3deg]"];

export default function Gallery() {
    return (
        <>
            {/* Mobile Gallery */}
            <section className="block md:hidden w-full relative flex h-[calc(560/412*100vw)] justify-center items-center overflow-hidden">
                <Image
                    src="/ui/gallery-bg.svg"
                    alt="Gallery Background"
                    fill
                    className="object-cover"
                />

                <div className="flex flex-col w-full items-center absolute top-[calc(36/412*100vw)]">
                    <h2 className="font-happy text-center text-[calc(24/421*100vw)] leading-none text-[#3D568F]">
                        Snappy&apos;s Gallery
                    </h2>
                </div>

                <div className="w-[calc(412/412*100vw)] h-auto items-center justify-center">
                    <Image
                        src="/ui/gallery-bg-2.png"
                        alt="Gallery Background"
                        width={500}
                        height={500}
                        className="bottom-[calc(28/412*100vw)] w-full object-contain absolute"
                    />

                    <div className="flex w-full gap-[calc(32/412*100vw)] py-[calc(32/412*100vw)] items-center justify-center mt-[calc(62/412*100vw)]">
                        <Marquee images={galleryImages} rotations={rotations} />
                    </div>
                </div>
            </section>

            {/* Tablet Gallery */}
            <section className="hidden md:flex lg:hidden w-full relative h-[calc(1024/834*100vw)] justify-center items-start overflow-hidden">
                <Image
                    src="/ui/gallery-bg.svg"
                    alt="Gallery Background"
                    fill
                    className="object-cover"
                />
                <div className="flex w-full items-center justify-center absolute top-[calc(100/834*100vw)]">
                    <h2 className="font-happy text-center text-[calc(30/834*100vw)] leading-none text-[#3D568F]">
                        Snappy&apos;s Gallery
                    </h2>
                </div>
                <div className="w-[calc(834/834*100vw)] h-auto items-center justify-center">
                    <Image
                        src="/ui/gallery-bg-tablet.png"
                        alt="Gallery Background"
                        width={500}
                        height={500}
                        className="bottom-[calc(72/834*100vw)] w-full object-contain absolute"
                    />
                    <div className="flex w-full gap-[calc(32/834*100vw)] py-[calc(32/834*100vw)] items-center justify-center mt-[calc(275/834*100vw)]">
                        <Marquee images={galleryImages} rotations={rotations} />
                    </div>
                </div>
            </section>

            {/* Desktop Gallery */}
            <section
                id="gallerydesktop"
                className="hidden lg:flex w-full relative h-[calc(1024/1440*var(--dw))] scroll-mt-[calc(48/1440*var(--dw))] justify-center items-start overflow-hidden"
            >
                <Image
                    src="/ui/gallery-bg-desktop.svg"
                    alt="Gallery Background"
                    fill
                    className="object-cover"
                />
                <div className="flex w-full items-center justify-center absolute top-[calc(100/1440*var(--dw))]">
                    <h2 className="font-happy text-center text-[calc(30/1440*var(--dw))] leading-none text-[#3D568F]">
                        Snappy&apos;s Gallery
                    </h2>
                </div>
                <div className="w-[calc(1440/1440*var(--dw))] h-auto items-center justify-center">
                    <Image
                        src="/ui/gallery-bg-desktop.png"
                        alt="Gallery Background"
                        width={1440}
                        height={1024}
                        draggable={false}
                        className="bottom-[calc(73/1440*var(--dw))] w-full object-contain absolute"
                    />
                    <div className="flex w-full gap-[calc(0/1440*var(--dw))] py-[calc(32/1440*var(--dw))] items-center justify-center mt-[calc(275/1440*var(--dw))]">
                        <Marquee images={galleryImages} rotations={rotations} />
                    </div>
                </div>
            </section>
        </>
    );
}
