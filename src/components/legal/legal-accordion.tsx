"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

type LegalAccordionItem = {
  label: string;
  content: string;
};

export default function LegalAccordion({
  items,
}: {
  items: LegalAccordionItem[];
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="flex w-full flex-col gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const panelId = `legal-accordion-panel-${index}`;
        const buttonId = `legal-accordion-button-${index}`;

        return (
          <div
            key={item.label}
            className="w-full rounded-[calc(8/412*100vw)] bg-white px-[calc(12/412*100vw)] py-[calc(8/412*100vw)] outline-[calc(1/412*100vw)] outline-black md:rounded-[calc(12/834*100vw)] md:px-[calc(16/834*100vw)] md:py-[calc(8/834*100vw)] md:outline-[calc(1/834*100vw)] lg:rounded-[calc(12/1440*var(--dw))] lg:px-[calc(8/1440*var(--dw))] lg:py-0 lg:outline-[calc(1/1440*var(--dw))]"
          >
            <button
              id={buttonId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex min-h-[calc(52/412*100vw)] w-full items-center justify-between gap-[calc(12/412*100vw)] p-[calc(16/412*100vw)] text-left md:min-h-[calc(66/834*100vw)] md:gap-[calc(16/834*100vw)] md:p-[calc(16/834*100vw)] lg:min-h-[calc(66/1440*var(--dw))] lg:gap-[calc(16/1440*var(--dw))] lg:p-[calc(16/1440*var(--dw))]"
            >
              <span className="font-quicksand text-[calc(14/412*100vw)] font-bold text-[#4F4448] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))]">
                {item.label}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`h-[calc(20/412*100vw)] w-[calc(20/412*100vw)] shrink-0 text-[#202024] transition-transform duration-200 md:h-[calc(20/834*100vw)] md:w-[calc(20/834*100vw)] lg:h-[calc(20/1440*var(--dw))] lg:w-[calc(20/1440*var(--dw))] ${
                  isOpen ? "rotate-180" : "rotate-0"
                }`}
              />
            </button>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="px-[calc(16/412*100vw)] pb-[calc(16/412*100vw)] md:px-[calc(16/834*100vw)] md:pb-[calc(16/834*100vw)] lg:px-[calc(16/1440*var(--dw))] lg:pb-[calc(16/1440*var(--dw))]"
            >
              <p className="font-quicksand text-[calc(14/412*100vw)] font-medium leading-snug text-[#1A1A1A] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))]">
                {item.content}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
