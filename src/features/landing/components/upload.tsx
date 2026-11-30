"use client";

import Image from "next/image";
import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";

const UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY = "snapstrip:upload-modes-back-route";

export default function Upload() {
    const handleUploadClick = () => {
        window.sessionStorage.setItem(UPLOAD_MODES_BACK_ROUTE_STORAGE_KEY, "/");
    };

    return (
        <>
            {/* Mobile Upload */}
            <section className="block md:hidden relative flex w-full h-[calc(852/412*100vw)] justify-center bg-[#fdfdf5]">
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto object-contain absolute"
                />

                <div className="flex flex-col w-full h-auto justify-center items-center absolute top-[calc(80/412*100vw)]">
                    <div className="self-stretch h-[calc(24/421*100vw)] text-center justify-center text-button text-[calc(24/421*100vw)] text-[#3D568F] font-happy">
                        Already got the perfect<br />shot?
                    </div>
                </div>
                <Image
                    src="/ui/upload-photo.webp"
                    alt="Upload Photo"
                    width={500}
                    height={500}
                    className="w-[calc(336/412*100vw)] h-auto object-contain absolute bottom-0"
                />
                <Link
                    href="/upload-modes"
                    onClick={handleUploadClick}
                    className="absolute bottom-[calc(152/412*100vw)] translate-x-[calc(4/412*100vw)]"
                >
                    <DefaultButton
                        className="w-[calc(124/412*100vw)] h-[calc(38/412*100vw)] bg-[#3D568F]"
                    />
                </Link>
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>

            {/* Tablet Upload */}
            <section className="hidden md:flex lg:hidden relative w-full h-[calc(1200/834*100vw)] justify-center bg-[#fdfdf5] overflow-hidden">
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(834/834*100vw)] h-auto object-contain absolute"
                />
                <div className="flex items-start justify-center mt-[calc(148/834*100vw)]">
                    <h2 className="font-happy text-[calc(30/834*100vw)] text-[#3D568F] text-center">
                        Already got the perfect<br />shot?
                    </h2>
                </div>
                <Image
                    src="/ui/upload-photo.webp"
                    alt="Upload Photo"
                    width={500}
                    height={500}
                    className="w-[calc(484/834*100vw)] h-auto object-contain absolute top-[calc(302/834*100vw)]"
                />
                <Link
                    href="/upload-modes"
                    onClick={handleUploadClick}
                    className="absolute bottom-[calc(152/834*100vw)] translate-x-[calc(7/834*100vw)]"
                >
                    <DefaultButton
                        className="w-[calc(212/834*100vw)] h-[calc(56/834*100vw)] bg-[#3D568F]"
                    />
                </Link>
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(834/834*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>

            {/* Desktop Upload */}
            <section className="hidden lg:flex relative w-full h-[calc(1086/1440*var(--dw))] justify-center bg-[#fdfdf5] overflow-hidden">
                <Image
                    src="/ui/about-desktop-ui.png"
                    alt="about-desktop-ui"
                    width={1440}
                    height={1026}
                    className="w-full h-auto object-contain absolute"
                />
                <div className="flex items-start justify-center mt-[calc(120/1440*var(--dw))]">
                    <h2 className="font-happy font-normal text-[#3D568F] text-[calc(32/1440*var(--dw))] mt-[calc(60/1440*var(--dw))]">
                        Already got the perfect shot?
                    </h2>
                    <Image
                        src="/ui/upload-photo-desktop.png"
                        alt="Upload Photo"
                        width={1440}
                        height={1026}
                        className="w-[calc(994/1440*var(--dw))] h-auto object-contain absolute top-[calc(282/1440*var(--dw))]"
                    />
                </div>
                <Link
                    href="/upload-modes"
                    onClick={handleUploadClick}
                    className="absolute bottom-[calc(152/1440*var(--dw))] translate-x-[calc(3.42/1440*var(--dw))]"
                >
                    <DefaultButton
                        width="w-[calc(116/1440*var(--dw))]"
                        height="h-[calc(54/1440*var(--dw))]"
                        bg="bg-[#3D568F]"
                    >
                        <h2 className="text-[calc(24/1440*var(--dw))] text-white font-semibold">
                            Upload
                        </h2>
                    </DefaultButton>
                </Link>
                <Image
                    src="/ui/about-desktop-ui.png"
                    alt="Curtain Design"
                    width={1440}
                    height={1026}
                    className="w-full h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>
        </>
    );
}
