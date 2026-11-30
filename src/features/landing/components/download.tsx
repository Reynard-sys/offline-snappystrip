import Image from "next/image";
import { downloadCards } from "../data";

export default function Download() {
    return (
        <>
            {/* Mobile Download */}
            <section className="block md:hidden w-full relative flex h-[calc(1072/412*100vw)] justify-center overflow-hidden">
                <div className="flex flex-col w-full items-center absolute top-[calc(80/412*100vw)]">
                    <h2 className="font-happy text-center text-[calc(24/421*100vw)] leading-none text-[#3D568F]">
                        Get Your Strip Instantly
                    </h2>
                    <div className="mt-[calc(32/412*100vw)] flex flex-col items-center gap-[calc(24/412*100vw)]">
                        {downloadCards.map((card) => (
                            <div
                                key={card.title}
                                className="w-[calc(320/412*100vw)] h-[calc(120/412*100vw)] items-center justify-start bg-white px-[calc(12/412*100vw)] py-[calc(16/412*100vw)] rounded-[calc(8/412*100vw)] outline-[calc(1/412*100vw)] outline-black inline-flex gap-[calc(20/412*100vw)]"
                            >
                                <div
                                    className="size-[calc(80/412*100vw)] rounded-md border-[calc(3.16/412*100vw)] border-rose-300 flex items-center justify-center shrink-0"
                                    style={
                                        {
                                            "--pink-stripe-width": "calc(24/412*100vw)",
                                            "--pink-stripe-gap": "calc(12/412*100vw)",
                                            width: "calc(84 / 412 * 100vw)",
                                            backgroundColor: "#fbe6ee",
                                            backgroundImage:
                                                "linear-gradient(to right, #f6d2dc 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                                            backgroundSize:
                                                "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                                            backgroundRepeat: "repeat",
                                            backgroundPosition: "calc(var(--pink-stripe-width)) top",
                                        } as React.CSSProperties
                                    }
                                >
                                    <Image
                                        src={card.image}
                                        alt={card.alt}
                                        width={500}
                                        height={500}
                                        className="w-[calc(56/412*100vw)] h-auto object-contain"
                                    />
                                </div>

                                <div className="flex flex-col w-full h-auto items-start justify-center">
                                    <h3 className="mt-[calc(12/412*100vw)] font-quicksand font-bold text-[calc(20/412*100vw)] leading-none text-[#3D568F]">
                                        {card.title}
                                    </h3>

                                    <p className="mt-[calc(8/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-semibold leading-snug text-stone-700 whitespace-pre-line">
                                        {card.description}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <Image
                    src="/ui/download-snappy.png"
                    alt="Snappy Download Mascot"
                    width={500}
                    height={500}
                    className="w-[calc(440/412*100vw)] max-w-none h-auto object-contain absolute -bottom-[calc(80/412*100vw)]"
                />
            </section>

            {/* Tablet Download */}
            <section className="hidden md:flex lg:hidden w-full relative flex-col h-[calc(1296/834*100vw)] justify-start overflow-hidden">
                <div className="flex items-start justify-center mt-[calc(80/834*100vw)] mb-[calc(80/834*100vw)]">
                    <h2 className="font-happy text-[calc(30/834*100vw)] text-[#3D568F]">
                        Get Your Strip Instantly
                    </h2>
                </div>
                <div className="flex flex-col gap-[calc(28/834*100vw)] items-center justify-center">
                    {downloadCards.map((card) => (
                        <div
                            key={card.title}
                            className="w-[calc(416/834*100vw)] h-[calc(133/834*100vw)] items-center justify-start bg-white rounded-[calc(10/834*100vw)] px-[calc(15/834*100vw)] py-[calc(20/834*100vw)] outline-[calc(1.5/834*100vw)] outline-black inline-flex gap-[calc(28/834*100vw)]"
                        >
                            <div
                                className="size-[calc(94/834*100vw)] rounded-[calc(8/834*100vw)] border-[calc(4/834*100vw)] border-rose-300 flex items-center justify-center shrink-0"
                                style={
                                    {
                                        "--pink-stripe-width": "calc(18/834*100vw)",
                                        "--pink-stripe-gap": "calc(24/834*100vw)",
                                        width: "calc(94 / 834 * 100vw)",
                                        backgroundColor: "#f6d2dc",
                                        backgroundImage:
                                            "linear-gradient(to right, #fbe6ee 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                                        backgroundSize:
                                            "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                                        backgroundRepeat: "repeat",
                                        backgroundPosition: "calc(var(--pink-stripe-width)) top",
                                    } as React.CSSProperties
                                }
                            >
                                <Image
                                    src={card.image}
                                    alt={card.alt}
                                    width={500}
                                    height={500}
                                    className="w-[calc(60/834*100vw)] h-auto object-contain"
                                />
                            </div>

                            <div className="flex flex-col w-full h-auto items-start justify-center">
                                <h3 className="mt-[calc(0/834*100vw)] font-quicksand font-bold text-[calc(24/834*100vw)] leading-none text-[#3D568F]">
                                    {card.title}
                                </h3>

                                <p className="mt-[calc(8/834*100vw)] font-quicksand text-[calc(18/834*100vw)] font-semibold leading-snug text-stone-700 whitespace-pre-line">
                                    {card.description}
                                </p>
                            </div>
                        </div>
                    ))}
                    <Image
                        src="/ui/download-snappy.png"
                        alt="Snappy Download Mascot"
                        width={500}
                        height={500}
                        className="w-[calc(571/834*100vw)] max-w-none h-auto object-contain mt-[calc(24/834*100vw)]"
                    />
                </div>
            </section>

            {/* Desktop Download */}
            <section className="hidden lg:flex w-full relative h-[calc(1024/1440*var(--dw))] justify-start items-start overflow-hidden">
                <Image
                    src="/ui/download-snappy.png"
                    alt="Snappy Download Mascot"
                    width={1440}
                    height={1026}
                    draggable={false}
                    className="w-[calc(788/1440*var(--dw))] max-w-none h-auto object-contain mt-[calc(207/1440*var(--dw))] ml-[calc(20/1440*var(--dw))]"
                />
                <div className="flex flex-col gap-[calc(28/1440*var(--dw))] items-center justify-center absolute top-[calc(320/1440*var(--dw))] right-[calc(110/1440*var(--dw))]">
                    <h2 className="font-happy text-[calc(32/1440*var(--dw))] text-[#3D568F]">
                        Get Your Strip Instantly
                    </h2>
                    {downloadCards.map((card) => (
                        <div
                            key={card.title}
                            className="w-[calc(416/1440*var(--dw))] h-[calc(133/1440*var(--dw))] items-center justify-start bg-white rounded-[calc(10/1440*var(--dw))] px-[calc(12/1440*var(--dw))] py-[calc(15/1440*var(--dw))] outline-[calc(1/1440*var(--dw))] outline-black inline-flex gap-[calc(18/1440*var(--dw))]"
                        >
                            <div
                                className="size-[calc(94/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] border-[calc(4/1440*var(--dw))] border-rose-300 flex items-center justify-center shrink-0"
                                style={
                                    {
                                        "--pink-stripe-width": "calc(13/1440*var(--dw))",
                                        "--pink-stripe-gap": "calc(17/1440*var(--dw))",
                                        width: "calc(94 / 1440 * var(--dw))",
                                        backgroundColor: "#f6d2dc",
                                        backgroundImage:
                                            "linear-gradient(to right, #fbe6ee 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                                        backgroundSize:
                                            "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                                        backgroundRepeat: "repeat",
                                        backgroundPosition: "calc(var(--pink-stripe-width)) top",
                                    } as React.CSSProperties
                                }
                            >
                                <Image
                                    src={card.image}
                                    alt={card.alt}
                                    width={500}
                                    height={500}
                                    draggable={false}
                                    className="w-[calc(70/1440*var(--dw))] h-auto object-contain"
                                />
                            </div>

                            <div className="flex flex-col w-full h-auto items-start justify-center">
                                <h3 className="font-quicksand font-bold text-[calc(24/1440*var(--dw))] leading-none text-[#3D568F]">
                                    {card.title}
                                </h3>

                                <p className="mt-[calc(8/1440*var(--dw))] font-quicksand text-[calc(18/1440*var(--dw))] font-semibold leading-snug text-stone-700 whitespace-pre-line">
                                    {card.description}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </>
    );
}
