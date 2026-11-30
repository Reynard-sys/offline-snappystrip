import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "7";

export const vherCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/vher.webp",
    enabled: true,
    startsAt: "2026-10-05T00:00:00+08:00",
    endsAt: "2026-10-08T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "7C1IG",
                "4-2",
                2160,
                3840,
                [
                    { x: 120, y: 120, width: 1920, height: 1070 },
                    { x: 120, y: 1185, width: 1920, height: 1070 },
                    { x: 120, y: 2260, width: 1920, height: 1070 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "7C13",
                "4-2",
                1200,
                2800,
                [
                    { x: 75, y: 120, width: 1064, height: 684 },
                    { x: 75, y: 845, width: 1064, height: 684 },
                    { x: 75, y: 1565, width: 1064, height: 684 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "7C14",
                "4-1",
                1200,
                3600,
                [
                    { x: 75, y: 115, width: 1064, height: 684 },
                    { x: 75, y: 870, width: 1064, height: 684 },
                    { x: 75, y: 1625, width: 1064, height: 684 },
                    { x: 75, y: 2380, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
