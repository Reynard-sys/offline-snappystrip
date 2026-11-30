import Image from "next/image";

export default function About() {
    return (
        <>
            {/* Mobile About */}
            <section
                id="about"
                className="block md:hidden relative flex w-full h-[calc(1130/412*100vw)] justify-center bg-[#fdfdf5]"
            >
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto object-contain absolute"
                />

                <Image
                    src="/ui/about-photobooth.webp"
                    alt="about-photobooth"
                    width={500}
                    height={500}
                    className="w-[calc(320/412*100vw)] h-auto object-contain absolute top-[calc(128/412*100vw)]"
                />

                <div className="absolute top-[calc(572/412*100vw)] w-[calc(320/412*100vw)]">
                    <Image
                        src="/ui/about-blue-container.png"
                        alt="About Container"
                        width={500}
                        height={500}
                        className="w-full h-auto object-contain"
                    />

                    <div className="absolute inset-0 flex flex-col items-center justify-start">
                        <h2 className="font-happy font-normal text-[#3D568F] text-[calc(24/412*100vw)] mt-[calc(36/412*100vw)]">
                            About
                        </h2>

                        <p className="font-quicksand font-semibold text-[#3D568F] text-[calc(13/412*100vw)] text-center mt-[calc(0/412*100vw)]">
                            SnappyStrip is your cutest photobooth on<br /> the internet.{" "}
                            <Image
                                src="/ui/custom-emoji.png"
                                alt="cat paw custom emoji"
                                width={16}
                                height={16}
                                className="inline-block w-[calc(24/412*100vw)] h-auto"
                            />{" "}
                            Pick from adorable<br /> premade strips or create one that<br /> matches your vibe, then snap and style in<br /> seconds.
                        </p>
                    </div>
                </div>

                <div className="absolute top-[calc(808/412*100vw)] w-[calc(320/412*100vw)]">
                    <Image
                        src="/ui/about-pink-container.png"
                        alt="About Container"
                        width={500}
                        height={500}
                        className="w-full h-auto object-contain absolute"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-start mt-[calc(32/412*100vw)]">
                        <Image
                            src="/ui/about-snappy.png"
                            alt="Smug Snappy Mascot"
                            width={500}
                            height={500}
                            className="w-[calc(96/412*100vw)] h-auto object-contain absolute"
                        />
                        <p className="font-quicksand font-bold text-red-400 text-[calc(14/412*100vw)] text-center mt-[calc(100/412*100vw)]">
                            Anytime. Anywhere.<br />
                            <span className="tracking-wide">
                                Snappy&apos;s got you!
                            </span>
                        </p>
                    </div>
                </div>

                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>

            {/* Tablet About */}
            <section
                id="abouttab"
                className="hidden md:flex lg:hidden relative w-full h-[calc(1421/834*100vw)] justify-center bg-[#fdfdf5]"
            >
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(834/834*100vw)] h-auto object-contain absolute"
                />
                <Image
                    src="/ui/about-photobooth.webp"
                    alt="about-photobooth"
                    width={500}
                    height={500}
                    className="w-[calc(488/834*100vw)] h-auto object-contain absolute top-[calc(104/834*100vw)]"
                />
                <div className="absolute top-[calc(748/834*100vw)] w-[calc(420/834*100vw)]">
                    <Image
                        src="/ui/about-blue-container.png"
                        alt="About Container"
                        width={500}
                        height={500}
                        className="w-full h-auto object-contain"
                    />

                    <div className="absolute inset-0 flex flex-col items-center justify-start gap-[calc(12/834*100vw)]">
                        <h2 className="font-happy font-normal text-[#3D568F] text-[calc(30/834*100vw)] mt-[calc(36/834*100vw)]">
                            About
                        </h2>

                        <p className="font-quicksand font-semibold text-[#3D568F] text-[calc(18/834*100vw)] text-center">
                            SnappyStrip is your cutest photobooth on<br /> the internet.{" "}
                            <Image
                                src="/ui/custom-emoji.png"
                                alt="cat paw custom emoji"
                                width={16}
                                height={16}
                                className="inline-block w-[calc(24/834*100vw)] h-auto"
                            />{" "}
                            Pick from adorable<br /> premade strips or create one that<br /> matches your vibe, then snap and style<br />in seconds.
                        </p>
                    </div>
                </div>
                <div className="absolute top-[calc(1052/834*100vw)] w-[calc(420/834*100vw)]">
                    <Image
                        src="/ui/about-pink-container.png"
                        alt="About Container"
                        width={500}
                        height={500}
                        className="w-full h-auto object-contain"
                    />

                    <div className="absolute inset-0 flex flex-col items-center justify-start mt-[calc(48/834*100vw)]">
                        <Image
                            src="/ui/about-snappy.png"
                            alt="Smug Snappy Mascot"
                            width={500}
                            height={500}
                            className="w-[calc(116/834*100vw)] h-auto object-contain absolute"
                        />
                        <p className="font-quicksand font-bold text-red-400 text-[calc(18/834*100vw)] text-center mt-[calc(116/834*100vw)]">
                            Anytime. Anywhere.<br />
                            <span className="tracking-wide">
                                Snappy&apos;s got you!
                            </span>
                        </p>
                    </div>
                </div>
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(834/834*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>

            {/* Desktop About */}
            <section
                id="aboutdesktop"
                className="hidden lg:flex relative w-full h-[calc(1026/1440*var(--dw))] justify-center bg-[#fdfdf5]"
            >
                <Image
                    src="/ui/about-desktop-ui.png"
                    alt="about-desktop-ui"
                    width={1440}
                    height={1026}
                    className="w-full h-auto object-contain absolute"
                />
                <div className="flex gap-[calc(100/1440*var(--dw))] justify-center items-center">
                    <div className="flex flex-col gap-[calc(56/1440*var(--dw))] items-center justify-center">
                        <div className="relative w-[calc(500/1440*var(--dw))]">
                            <Image
                                src="/ui/about-blue-container.png"
                                alt="About Container"
                                width={500}
                                height={500}
                                className="w-[calc(500/1440*var(--dw))] h-auto object-contain"
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-start gap-[calc(12/1440*var(--dw))]">
                                <h2 className="font-happy font-normal text-[#3D568F] text-[calc(32/1440*var(--dw))] mt-[calc(60/1440*var(--dw))]">
                                    About
                                </h2>

                                <p className="font-quicksand font-semibold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-center">
                                    SnappyStrip is your cutest photobooth<br /> on the internet.{" "}
                                    <Image
                                        src="/ui/custom-emoji.png"
                                        alt="cat paw custom emoji"
                                        width={16}
                                        height={16}
                                        className="inline-block w-[calc(32/1440*var(--dw))] h-auto"
                                    />{" "}
                                    Pick from<br />adorable premade strips or create<br />one that matches your vibe, then<br />snap and style in seconds.
                                </p>
                            </div>
                        </div>
                        <div className="relative w-[calc(500/1440*var(--dw))]">
                            <Image
                                src="/ui/about-pink-container.png"
                                alt="About Container"
                                width={500}
                                height={500}
                                className="w-[calc(500/1440*var(--dw))] h-auto object-contain"
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-start gap-[calc(12/1440*var(--dw))] mt-[calc(64/1440*var(--dw))]">
                                <Image
                                    src="/ui/about-snappy.png"
                                    alt="Smug Snappy Mascot"
                                    width={500}
                                    height={500}
                                    className="w-[calc(116/1440*var(--dw))] h-auto object-contain absolute"
                                />

                                <p className="font-quicksand font-bold text-red-400 text-[calc(18/1440*var(--dw))] text-center mt-[calc(124/1440*var(--dw))]">
                                    Anytime. Anywhere.<br />
                                    <span className="tracking-wide">
                                        Snappy&apos;s got you!
                                    </span>
                                </p>
                            </div>
                        </div>
                    </div>
                    <Image
                        src="/ui/about-photobooth.webp"
                        alt="about-photobooth"
                        width={1440}
                        height={1026}
                        className="w-[calc(629/1440*var(--dw))] h-auto object-contain"
                    />
                </div>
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
