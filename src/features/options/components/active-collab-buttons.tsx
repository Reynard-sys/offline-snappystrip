"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CollabButton from "@/components/ui/CollabButton";
import {
    COLLAB_CAMPAIGNS,
    getActiveCollabCampaigns,
    getCollabAvailability,
} from "@/data/collab-strips";
import { startCollabEditorFlow } from "@/lib/editor-flow";

const CLOCK_REFRESH_MS = 60_000;

export default function ActiveCollabButtons() {
    const [now, setNow] = useState(() => Date.now());
    const activeCampaigns = useMemo(() => getActiveCollabCampaigns(now), [now]);

    useEffect(() => {
        const boundaryTimes = COLLAB_CAMPAIGNS.flatMap((campaign) => [
            campaign.startsAt ? Date.parse(campaign.startsAt) : Number.NaN,
            campaign.endsAt ? Date.parse(campaign.endsAt) : Number.NaN,
        ]).filter((timestamp) => Number.isFinite(timestamp) && timestamp > now);
        const nextBoundary = boundaryTimes.length > 0
            ? Math.min(...boundaryTimes)
            : Number.POSITIVE_INFINITY;
        const refreshDelay = Math.max(
            50,
            Math.min(CLOCK_REFRESH_MS, nextBoundary - now + 50),
        );
        const timeoutId = window.setTimeout(() => setNow(Date.now()), refreshDelay);

        return () => window.clearTimeout(timeoutId);
    }, [now]);

    if (activeCampaigns.length === 0) return null;

    return (
        <div
            data-active-collab-buttons
            className="flex flex-col items-center gap-[calc(20/412*100vw)] md:gap-[calc(20/834*100vw)] lg:gap-[calc(20/1440*var(--dw))]"
        >
            {activeCampaigns.map((campaign) => (
                <Link
                    key={campaign.id}
                    href="/use"
                    className="z-2"
                    aria-label={campaign.name}
                    onClick={(event) => {
                        if (getCollabAvailability(campaign) !== "active") {
                            event.preventDefault();
                            setNow(Date.now());
                            return;
                        }

                        startCollabEditorFlow(campaign.id);
                    }}
                >
                    <CollabButton image={campaign.buttonImageSrc} shadow={campaign.buttonShadow}>
                        <h3 className="font-happy text-[calc(20/412*100vw)] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:text-[calc(24/834*100vw)] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:text-[calc(24/1440*var(--dw))] lg:leading-[calc(24/1440*var(--dw))] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                            {campaign.name}
                        </h3>
                    </CollabButton>
                </Link>
            ))}
        </div>
    );
}
