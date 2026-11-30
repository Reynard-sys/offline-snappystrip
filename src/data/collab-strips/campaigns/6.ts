import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "6";

export const marcoCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/marco.webp",
    enabled: true,
    startsAt: "2026-09-19T00:00:00+08:00",
    endsAt: "2026-09-21T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "6C1IG",
                "Marco",
                2160,
                3840,
                [
                    { x: 180, y: 300, width: 1920, height: 1080 },
                    { x: 180, y: 1350, width: 1920, height: 1080 },
                    { x: 180, y: 2405, width: 1920, height: 1080 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "6C13",
                "Marco",
                1200,
                2800,
                [
                    { x: 75, y: 230, width: 1064, height: 684 },
                    { x: 75, y: 955, width: 1064, height: 684 },
                    { x: 75, y: 1675, width: 1064, height: 684 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "6C14",
                "Marco",
                1200,
                3600,
                [
                    { x: 75, y: 290, width: 1064, height: 684 },
                    { x: 75, y: 1010, width: 1064, height: 684 },
                    { x: 75, y: 1730, width: 1064, height: 684 },
                    { x: 75, y: 2450, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
