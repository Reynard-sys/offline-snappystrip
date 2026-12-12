import type { StripMode } from "@/data/premade-strips";
import { mscphCampaign } from "./campaigns/1";
import { cfbciCampaign } from "./campaigns/2";
import { onepieceCampaign } from "./campaigns/3";
import type {
    CollabAvailability,
    CollabCampaign,
    CollabStrip,
} from "./types";
import { sevenCampaign } from "./campaigns/4";
import { flmCampaign } from "./campaigns/5";
import { marcoCampaign } from "./campaigns/6";
import { vherCampaign } from "./campaigns/7";
import { halloweenCampaign } from "./campaigns/8";
import { hungergamesCampaign } from "./campaigns/9";
import { awsCampaign } from "./campaigns/10";
import { netconfCampaign } from "./campaigns/11";
import { dismissaltimeCampaign } from "./campaigns/12";
import { saturnCampaign } from "./campaigns/13";
import { notionCampaign } from "./campaigns/14";



export type { CollabAvailability, CollabCampaign, CollabStrip } from "./types";

export const COLLAB_CAMPAIGNS: CollabCampaign[] = [mscphCampaign, cfbciCampaign, onepieceCampaign, sevenCampaign, flmCampaign, marcoCampaign, vherCampaign, halloweenCampaign, hungergamesCampaign, awsCampaign, netconfCampaign, dismissaltimeCampaign, saturnCampaign, notionCampaign];

export function findCollabCampaign(collabId: string | null | undefined) {
    if (!collabId) return null;

    return COLLAB_CAMPAIGNS.find((campaign) => campaign.id === collabId) ?? null;
}

const parseBoundary = (value: string | null, fallback: number) => {
    if (!value) return fallback;

    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : fallback;
};

export function getCollabAvailability(
    campaign: CollabCampaign,
    now = Date.now(),
): CollabAvailability {
    if (!campaign.enabled) return "disabled";

    const startsAt = parseBoundary(campaign.startsAt, Number.NEGATIVE_INFINITY);
    const endsAt = parseBoundary(campaign.endsAt, Number.POSITIVE_INFINITY);

    if (now < startsAt) return "upcoming";
    if (now > endsAt) return "expired";
    return "active";
}

export function getActiveCollabCampaigns(now = Date.now()) {
    return COLLAB_CAMPAIGNS.filter(
        (campaign) => getCollabAvailability(campaign, now) === "active",
    );
}

export function canContinueCollabCampaign(
    campaign: CollabCampaign,
    collabStartedAt: number | null,
) {
    if (!campaign.enabled || collabStartedAt === null) return false;

    const startsAt = parseBoundary(campaign.startsAt, Number.NEGATIVE_INFINITY);
    const endsAt = parseBoundary(campaign.endsAt, Number.POSITIVE_INFINITY);

    return collabStartedAt >= startsAt && collabStartedAt <= endsAt;
}

export function getCollabStripsByMode(
    collabId: string | null | undefined,
    mode: StripMode,
) {
    return findCollabCampaign(collabId)?.stripsByMode[mode] ?? [];
}

export function findCollabStrip(
    collabId: string | null | undefined,
    mode: StripMode,
    stripId: string | null | undefined,
): CollabStrip | null {
    const strips = getCollabStripsByMode(collabId, mode);

    return strips.find((strip) => strip.id === stripId) ?? strips[0] ?? null;
}
