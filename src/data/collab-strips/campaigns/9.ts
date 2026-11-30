import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "9";

export const hungergamesCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/hunger.webp",
    enabled: true,
    startsAt: "2026-11-19T00:00:00+08:00",
    endsAt: "2026-11-30T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "9C1IG",
                "Hunger Games",
                2160,
                3840,
                [
                    { x: 190, y: 155, width: 1780, height: 1025 },
                    { x: 190, y: 1190, width: 1780, height: 1025 },
                    { x: 190, y: 2230, width: 1780, height: 1025 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "9C13",
                "Hunger Games",
                1200,
                2800,
                [
                    { x: 80, y: 280, width: 1040, height: 670 },
                    { x: 80, y: 995, width: 1040, height: 670 },
                    { x: 80, y: 1710, width: 1040, height: 670 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "9C14",
                "Hunger Games",
                1200,
                3600,
                [
                    { x: 78, y: 279, width: 1045, height: 670 },
                    { x: 78, y: 1025, width: 1045, height: 670 },
                    { x: 78, y: 1770, width: 1045, height: 670 },
                    { x: 78, y: 2515, width: 1045, height: 670 },
                ],
            ),
        ],
    },
};
