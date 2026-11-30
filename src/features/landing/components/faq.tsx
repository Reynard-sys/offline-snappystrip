"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { faqAccordions } from "../data";

export default function FAQ() {
    const [openIndex, setOpenIndex] = useState<number | null>(null);

    const toggleAccordion = (index: number) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    return (
        <>
            {/* Mobile FAQ */}
            <section
                id="faq"
                className="block md:hidden w-full relative flex h-[calc(740/412*100vw)] justify-center overflow-hidden scroll-mt-[calc(32/412*100vw)]"
            >
                <div className="flex flex-col w-full items-center absolute top-[calc(80/412*100vw)]">
                    <h2 className="font-happy text-center text-[calc(24/421*100vw)] leading-none text-[#3D568F]">
                        Frequently Asked
                        <br />
                        Questions
                    </h2>
                    <div className="mt-[calc(32/412*100vw)] flex flex-col items-center gap-[calc(12/412*100vw)]">
                        {faqAccordions.map((card, index) => {
                            const isOpen = openIndex === index;
                            const buttonId = `mobile-faq-button-${index}`;
                            const panelId = `mobile-faq-panel-${index}`;

                            return (
                                <div
                                    key={card.question}
                                    className="w-[calc(340/412*100vw)] items-center justify-start bg-white px-[calc(12/412*100vw)] py-[calc(16/412*100vw)] rounded-[calc(8/412*100vw)] outline-[calc(1/412*100vw)] outline-black flex-col"
                                >
                                    <button
                                        id={buttonId}
                                        type="button"
                                        aria-expanded={isOpen}
                                        aria-controls={panelId}
                                        onClick={() => toggleAccordion(index)}
                                        className="flex h-[calc(36/412*100vw)] w-full items-center justify-between px-[calc(12/412*100vw)] py-[calc(16/412*100vw)] text-left"
                                    >
                                        <span className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448]">
                                            {card.question}
                                        </span>

                                        <ChevronDown
                                            className={`h-[calc(20/412*100vw)] w-[calc(20/412*100vw)] text-[#202024] transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"
                                                }`}
                                        />
                                    </button>

                                    <div
                                        id={panelId}
                                        role="region"
                                        aria-labelledby={buttonId}
                                        hidden={!isOpen}
                                        className="px-[calc(12/412*100vw)] pb-[calc(16/412*100vw)]"
                                    >
                                        <p className="font-quicksand text-[calc(14/412*100vw)] font-medium leading-snug text-[#1A1A1A]">
                                            {card.answer}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Tablet FAQ */}
            <section
                id="faqtab"
                className="hidden md:flex lg:hidden w-full relative flex-col h-[calc(972/834*100vw)] justify-start overflow-hidden scroll-mt-[calc(110/834*100vw)]"
            >
                <div className="flex flex-col items-center gap-[calc(80/834*100vw)] mt-[calc(84/834*100vw)]">
                    <h2 className="font-happy text-[calc(32/834*100vw)] text-[#3D568F] ">
                        Frequently Asked Questions
                    </h2>
                    <div className="flex flex-col items-center gap-[calc(12/834*100vw)]">
                        {faqAccordions.map((card, index) => {
                            const isOpen = openIndex === index;
                            const buttonId = `tablet-faq-button-${index}`;
                            const panelId = `tablet-faq-panel-${index}`;

                            return (
                                <div
                                    key={card.question}
                                    className="w-[calc(656/834*100vw)] items-center justify-start bg-white p-[calc(16/834*100vw)] rounded-[calc(12/834*100vw)] outline-[calc(1/834*100vw)] outline-black flex-col"
                                >
                                    <button
                                        id={buttonId}
                                        type="button"
                                        aria-expanded={isOpen}
                                        aria-controls={panelId}
                                        onClick={() => toggleAccordion(index)}
                                        className="flex h-[calc(66/834*100vw)] w-full items-center justify-between p-[calc(16/834*100vw)] text-left"
                                    >
                                        <span className="font-quicksand text-[calc(18/834*100vw)] font-bold text-[#4F4448]">
                                            {card.question}
                                        </span>

                                        <ChevronDown
                                            className={`h-[calc(20/834*100vw)] w-[calc(20/834*100vw)] text-[#202024] transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"
                                                }`}
                                        />
                                    </button>

                                    <div
                                        id={panelId}
                                        role="region"
                                        aria-labelledby={buttonId}
                                        hidden={!isOpen}
                                        className="px-[calc(16/834*100vw)] pb-[calc(16/834*100vw)]"
                                    >
                                        <p className="font-quicksand text-[calc(16/834*100vw)] font-medium leading-snug text-[#1A1A1A]">
                                            {card.answer}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Desktop FAQ */}
            <section
                id="faqdesktop"
                className="hidden lg:flex w-full relative flex-col h-[calc(960/1440*var(--dw))] justify-start overflow-hidden scroll-mt-[calc(0/1440*var(--dw))]"
            >
                <div className="flex flex-col items-center gap-[calc(80/1440*var(--dw))] mt-[calc(200/1440*var(--dw))]">
                    <h2 className="font-happy text-[calc(32/1440*var(--dw))] text-[#3D568F] ">
                        Frequently Asked Questions
                    </h2>
                    <div className="flex flex-col items-center gap-[calc(12/1440*var(--dw))]">
                        {faqAccordions.map((card, index) => {
                            const isOpen = openIndex === index;
                            const buttonId = `desktop-faq-button-${index}`;
                            const panelId = `desktop-faq-panel-${index}`;

                            return (
                                <div
                                    key={card.question}
                                    className="w-[calc(967/1440*var(--dw))] items-center justify-start bg-white px-[calc(8/1440*var(--dw))] rounded-[calc(12/1440*var(--dw))] outline-[calc(1/1440*var(--dw))] outline-black flex-col"
                                >
                                    <button
                                        id={buttonId}
                                        type="button"
                                        aria-expanded={isOpen}
                                        aria-controls={panelId}
                                        onClick={() => toggleAccordion(index)}
                                        className="flex h-[calc(66/1440*var(--dw))] w-full items-center justify-between p-[calc(16/1440*var(--dw))] text-left"
                                    >
                                        <span className="font-quicksand text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448]">
                                            {card.question}
                                        </span>

                                        <ChevronDown
                                            className={`h-[calc(20/1440*var(--dw))] w-[calc(20/1440*var(--dw))] text-[#202024] transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"
                                                }`}
                                        />
                                    </button>

                                    <div
                                        id={panelId}
                                        role="region"
                                        aria-labelledby={buttonId}
                                        hidden={!isOpen}
                                        className="px-[calc(16/1440*var(--dw))] pb-[calc(16/1440*var(--dw))]"
                                    >
                                        <p className="font-quicksand text-[calc(18/1440*var(--dw))] font-medium leading-snug text-[#1A1A1A]">
                                            {card.answer}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>
        </>
    );
}
