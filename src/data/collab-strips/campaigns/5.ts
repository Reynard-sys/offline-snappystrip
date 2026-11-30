import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "5";

export const flmCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/flm.webp",
    enabled: true,
    startsAt: "2026-11-11T00:00:00+08:00",
    endsAt: "2026-11-12T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "5C1IG",
                "Founders Live in Manila",
                2160,
                3840,
                [
                    { x: 180, y: 260, width: 1920, height: 1080 },
                    { x: 180, y: 1300, width: 1920, height: 1080 },
                    { x: 180, y: 2340, width: 1920, height: 1080 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "5C13",
                "Founders Live in Manila",
                1200,
                2800,
                [
                    { x: 75, y: 220, width: 1064, height: 684 },
                    { x: 75, y: 940, width: 1064, height: 684 },
                    { x: 75, y: 1657, width: 1064, height: 684 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "5C14",
                "Founders Live in Manila",
                1200,
                3600,
                [
                    { x: 75, y: 265, width: 1064, height: 684 },
                    { x: 75, y: 980, width: 1064, height: 684 },
                    { x: 75, y: 1688, width: 1064, height: 684 },
                    { x: 75, y: 2405, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
