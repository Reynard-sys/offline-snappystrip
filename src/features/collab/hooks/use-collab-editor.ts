"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { filterNames } from "@/components/ui/filters";
import { applyImageFilter, waitForNextFrame } from "@/lib/apply-image-filter";
import { revokeObjectUrl } from "@/lib/object-url";
import {
    canContinueCollabCampaign,
    findCollabCampaign,
    findCollabStrip,
} from "@/data/collab-strips";
import {
    isStripMode,
    type StripMode,
} from "@/data/premade-strips";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

export const COLLAB_PREVIEW_WIDTH_BY_MODE: Record<StripMode, number> = {
    "IG story": 228,
    "Standard 3": 190,
    "Standard 4": 148,
};

export function useCollabEditor() {
    const router = useRouter();
    const {
        activeCollabId,
        collabStartedAt,
        finalStripConfig,
        filteredPhotos,
        numberOfShots,
        originalPhotos,
        photoSource,
        selectedMode,
        setFilteredPhotos,
        setFinalStripConfig,
        uploadedPhotoSlots,
    } = usePhotoboothSessionStore();
    const stripMode: StripMode = isStripMode(selectedMode) ? selectedMode : "IG story";
    const campaign = findCollabCampaign(activeCollabId);
    const canContinue = campaign
        ? canContinueCollabCampaign(campaign, collabStartedAt)
        : false;
    const stripsForMode = useMemo(
        () => campaign?.stripsByMode[stripMode] ?? [],
        [campaign, stripMode],
    );
    const savedCollabConfig = finalStripConfig.editorMode === "collab"
        ? finalStripConfig.collabStrip
        : null;
    const initialStrip = findCollabStrip(
        activeCollabId,
        stripMode,
        savedCollabConfig?.collabId === activeCollabId
            && savedCollabConfig.mode === stripMode
            ? savedCollabConfig.stripId
            : null,
    );
    const [selectedStripId, setSelectedStripId] = useState(initialStrip?.id ?? "");
    const [selectedFilter, setSelectedFilter] = useState(
        finalStripConfig.editorMode === "collab"
            ? finalStripConfig.selectedFilter
            : "None",
    );
    const filterRequestIdRef = useRef(0);
    const selectedStrip = useMemo(
        () => stripsForMode.find((strip) => strip.id === selectedStripId)
            ?? stripsForMode[0]
            ?? null,
        [selectedStripId, stripsForMode],
    );

    const handleFilterChange = async (filterName: string) => {
        const requestId = filterRequestIdRef.current + 1;
        filterRequestIdRef.current = requestId;
        setSelectedFilter(filterName);
        await waitForNextFrame();

        const nextFilteredPhotos = await Promise.all(
            originalPhotos.map((photoUrl) => {
                if (!photoUrl) return photoUrl;
                return applyImageFilter(photoUrl, filterName);
            }),
        );

        if (requestId !== filterRequestIdRef.current) {
            nextFilteredPhotos.forEach((filteredPhotoUrl, index) => {
                if (filteredPhotoUrl !== originalPhotos[index]) {
                    revokeObjectUrl(filteredPhotoUrl);
                }
            });
            return;
        }

        setFilteredPhotos(nextFilteredPhotos);
    };

    const handlePhotoChange = () => {
        router.push(photoSource === "upload" ? "/upload" : "/retake");
    };

    const handleNext = () => {
        if (!selectedStrip || !campaign || !canContinue) return;

        setFinalStripConfig({
            editorMode: "collab",
            backgroundColor: "#000000",
            borderColor: "#000000",
            borderThickness: 0,
            slotShapes: {},
            selectedFilter,
            customStrip: null,
            premadeStrip: null,
            collabStrip: {
                collabId: campaign.id,
                stripId: selectedStrip.id,
                mode: selectedStrip.mode,
            },
        });
    };

    useEffect(() => {
        const hasEnoughPhotos = originalPhotos.filter(Boolean).length >= numberOfShots;

        if (!hasEnoughPhotos || !canContinue || stripsForMode.length === 0) {
            router.replace("/options");
        }
    }, [canContinue, numberOfShots, originalPhotos, router, stripsForMode.length]);

    return {
        filterNames,
        filteredPhotos,
        handleFilterChange,
        handleNext,
        handlePhotoChange,
        photoSource,
        previewWidth: COLLAB_PREVIEW_WIDTH_BY_MODE[stripMode],
        selectedFilter,
        selectedStrip,
        selectedStripId,
        setSelectedStripId,
        stripsForMode,
        uploadedPhotoSlots,
    };
}

export type CollabEditor = ReturnType<typeof useCollabEditor>;
