"use client";

import { PREMADE_STRIPS_BY_MODE, type StripMode } from "@/data/premade-strips";
import Pagination from "@/components/ui/pagination";

type PremadeStripPickerProps = {
    mode: StripMode;
    selectedStripId: string;
    onSelectStrip: (stripId: string) => void;
};

export default function PremadeStripPicker({
    mode,
    selectedStripId,
    onSelectStrip,
}: PremadeStripPickerProps) {
    const strips = PREMADE_STRIPS_BY_MODE[mode];
    const selectedStrip = strips.find((strip) => strip.id === selectedStripId) ?? strips[0] ?? null;
    const stripNames = strips.map((strip) => strip.name);

    const handleSelectStripName = (stripName: string) => {
        const selectedStripByName = strips.find((strip) => strip.name === stripName);
        if (!selectedStripByName) return;

        onSelectStrip(selectedStripByName.id);
    };

    return (
        <Pagination
            choices={stripNames}
            title="Strip Design"
            width="w-[calc(360/412*100vw)] md:w-[calc(554/834*100vw)] lg:w-[calc(575/1440*var(--dw))]"
            pt="pt-[calc(20/412*100vw)] md:pt-[calc(24/834*100vw)] lg:pt-[calc(18/1440*var(--dw))]"
            pl="pl-[calc(18/412*100vw)] md:pl-[calc(18/834*100vw)] lg:pl-[calc(18/1440*var(--dw))]"
            pr="pr-[calc(18/412*100vw)] md:pr-[calc(18/834*100vw)] lg:pr-[calc(18/1440*var(--dw))]"
            pb="pb-[calc(20/412*100vw)] md:pb-[calc(20/834*100vw)] lg:pb-[calc(18/1440*var(--dw))]"
            rounded="rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]"
            columns={4}
            rows={2}
            value={selectedStrip?.name ?? ""}
            onChange={handleSelectStripName}
        />
    );
}
