"use client";

import Image from "next/image";
import DefaultButton from "@/components/ui/default-button";
import { createCards } from "../data";
import type { IntendedEditor } from "@/lib/intended-editor";
import { startNewEditorFlow } from "@/lib/editor-flow";
import Link from "next/link";

export default function CreateYourWay() {
    const handleCreateCardClick = (editor: IntendedEditor) => {
        startNewEditorFlow(editor);
    };

    return (
        <>
            {/* Mobile Create Your Way */}
            <section className="block md:hidden w-full relative flex h-[calc(992/412*100vw)] justify-center">
                <div className="flex flex-col w-full items-center absolute top-[calc(80/412*100vw)]">
                    <h2 className="font-happy text-center text-[calc(24/421*100vw)] leading-none text-[#3D568F]">
                        Create it your way
                    </h2>

                    <div className="mt-[calc(40/412*100vw)] flex flex-col items-center gap-[calc(24/412*100vw)]">
                        {createCards.map((card) => (
                            <div
                                key={card.title}
                                className="flex w-[calc(248/412*100vw)] h-[calc(240/412*100vw)] flex-col items-center justify-center bg-white px-[calc(8/412*100vw)] py-[calc(16/412*100vw)] text-center outline outline-1 outline-offset-[-1px] outline-stone-700"
                            >
                                <Image
                                    src={card.image}
                                    alt={card.alt}
                                    width={500}
                                    height={500}
                                    className="w-[calc(96/412*100vw)] h-auto object-contain"
                                />

                                <h3 className="mt-[calc(12/412*100vw)] font-quicksand font-bold text-[calc(16/412*100vw)] leading-none text-[#3D568F]">
                                    {card.title}
                                </h3>

                                <p className="mt-[calc(8/412*100vw)] font-quicksand text-[calc(14/412*100vw)] font-medium leading-snug text-stone-700 whitespace-pre-line ">
                                    {card.description}
                                </p>
                                <Link
                                    href={card.href}
                                    onClick={() => handleCreateCardClick(card.editor)}
                                >
                                    <DefaultButton
                                        className="w-[calc(160/412*100vw)] h-[calc(36/412*100vw)] mt-[calc(12/412*100vw)]"
                                    >
                                        <h2 className="text-[calc(14/412*100vw)] text-white font-semibold tracking-wide">
                                            {card.button}
                                        </h2>
                                    </DefaultButton>
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Tablet Create Your Way */}
            <section className="hidden md:flex lg:hidden w-full relative h-[calc(1194/834*100vw)] justify-center">
                <div className="flex flex-col w-full items-center mt-[calc(100/834*100vw)] gap-[calc(80/834*100vw)]">
                    <h2 className="font-happy text-center text-[calc(30/834*100vw)] leading-none text-[#3D568F]">
                        Create it your way
                    </h2>
                    <div className="flex flex-col items-center gap-[calc(36/834*100vw)]">
                        {createCards.map((card) => (
                            <div
                                key={card.title}
                                className="relative flex w-[calc(566/834*100vw)] h-[calc(266/834*100vw)]"
                            >
                                <Image
                                    src="/ui/tablet-create-bg.png"
                                    alt="Background"
                                    width={500}
                                    height={500}
                                    className="w-[calc(566/834*100vw)] h-auto object-contain"
                                />
                                <div className="absolute inset-0 z-10 flex items-center justify-center gap-[calc(32/834*100vw)]">
                                    <Image
                                        src={card.image}
                                        alt={card.alt}
                                        width={500}
                                        height={500}
                                        className="w-[calc(152/834*100vw)] h-auto object-contain"
                                    />
                                    <div className="flex flex-col w-[calc(270/834*100vw)] gap-[calc(12/834*100vw)] items-center justify-center">
                                        <h3 className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center">
                                            {card.title}
                                        </h3>
                                        <p className="font-quicksand font-medium text-[#3D3538] text-[calc(18/834*100vw)] text-center">
                                            {card.description}
                                        </p>
                                        <Link
                                            href={card.href}
                                            onClick={() => handleCreateCardClick(card.editor)}
                                        >
                                            <DefaultButton
                                                className="w-[calc(151/834*100vw)] h-[calc(47/834*100vw)] mt-[calc(20/834*100vw)]"
                                            >
                                                <h2 className="text-[calc(16/834*100vw)] text-white font-semibold tracking-wide">
                                                    {card.button}
                                                </h2>
                                            </DefaultButton>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Desktop Create Your Way */}
            <section
                id="createyourwaydesktop"
                className="hidden lg:flex w-full relative h-[calc(1022/1440*var(--dw))] justify-center scroll-mt-[calc(-60/1440*var(--dw))]"
            >
                <div className="flex flex-col w-full items-center mt-[calc(152/1440*var(--dw))] gap-[calc(116/1440*var(--dw))]">
                    <h2 className="font-happy text-center text-[calc(30/1440*var(--dw))] leading-none text-[#3D568F]">
                        Create it your way
                    </h2>
                    <div className="flex items-center justify-center gap-[calc(80/1440*var(--dw))]">
                        {createCards.map((card) => (
                            <div
                                key={card.title}
                                className="relative flex w-full"
                            >
                                <Image
                                    src="/ui/desktop-create-bg.png"
                                    alt="Background"
                                    width={500}
                                    height={500}
                                    className="w-[calc(321/1440*var(--dw))] h-auto object-contain"
                                />
                                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center">
                                    <Image
                                        src={card.image}
                                        alt={card.alt}
                                        width={500}
                                        height={500}
                                        className="w-[calc(152/1440*var(--dw))] h-auto object-contain mt-[calc(24/1440*var(--dw))]"
                                    />

                                    <h3 className="w-[calc(160/1440*var(--dw))] font-quicksand font-bold text-[#3D568F] text-[calc(24/1440*var(--dw))] text-center leading-[calc(32/1440*var(--dw))] mt-[calc(24/1440*var(--dw))]">
                                        {card.title}
                                    </h3>
                                    <p className="w-[calc(222/1440*var(--dw))] font-quicksand font-medium text-[#3D3538] text-[calc(18/1440*var(--dw))] text-center mt-[calc(4/1440*var(--dw))]">
                                        {card.description}
                                    </p>
                                    <Link
                                        href={card.href}
                                        onClick={() => handleCreateCardClick(card.editor)}
                                    >
                                        <DefaultButton
                                            className="w-[calc(192/1440*var(--dw))] h-[calc(54/1440*var(--dw))] mt-[calc(32/1440*var(--dw))]"
                                        >
                                            <h2 className="text-[calc(16/1440*var(--dw))] text-white font-semibold tracking-wide">
                                                {card.button}
                                            </h2>
                                        </DefaultButton>
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </>
    );
}
