import type { PremadeStrip, StripMode } from "@/data/premade-strips";

export type CollabStrip = PremadeStrip & {
    collabId: string;
};

export type CollabCampaign = {
    id: string;
    name: string;
    buttonImageSrc: string;
    buttonShadow?: string;
    enabled: boolean;
    startsAt: string | null;
    endsAt: string | null;
    stripsByMode: Record<StripMode, CollabStrip[]>;
};

export type CollabAvailability = "upcoming" | "active" | "expired" | "disabled";
