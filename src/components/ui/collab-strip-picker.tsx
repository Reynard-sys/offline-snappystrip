"use client";

import Pagination from "@/components/ui/pagination";
import type { CollabStrip } from "@/data/collab-strips";

type CollabStripPickerProps = {
    strips: CollabStrip[];
    selectedStripId: string;
    onSelectStrip: (stripId: string) => void;
};

export default function CollabStripPicker({
    strips,
    selectedStripId,
    onSelectStrip,
}: CollabStripPickerProps) {
    const selectedStrip = strips.find((strip) => strip.id === selectedStripId)
        ?? strips[0]
        ?? null;
    const stripNames = strips.map((strip) => strip.name);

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
            onChange={(stripName) => {
                const strip = strips.find((candidate) => candidate.name === stripName);
                if (strip) onSelectStrip(strip.id);
            }}
        />
    );
}
