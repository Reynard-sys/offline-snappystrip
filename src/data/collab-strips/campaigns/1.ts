import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "1";

export const mscphCampaign: CollabCampaign = {
    id: collabId,
    name: "Snappy x MSCPH",
    buttonImageSrc: "/collab/ui/msc.webp",
    enabled: true,
    startsAt: "2026-07-31T00:00:00+08:00",
    endsAt: "2026-08-01T11:59:59+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "1C1IG",
                "MSCPH 1",
                2160,
                3840,
                [
                    { x: 123, y: 177, width: 1920, height: 1080 },
                    { x: 123, y: 1234, width: 1920, height: 1080 },
                    { x: 123, y: 2290, width: 1920, height: 1080 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "1C13",
                "MSCPH 1",
                1200,
                2800,
                [
                    { x: 75, y: 115, width: 1064, height: 684 },
                    { x: 75, y: 837, width: 1064, height: 684 },
                    { x: 75, y: 1557, width: 1064, height: 684 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "1C14",
                "MSCPH 1",
                1200,
                3600,
                [
                    { x: 75, y: 115, width: 1064, height: 684 },
                    { x: 75, y: 837, width: 1064, height: 684 },
                    { x: 75, y: 1558, width: 1064, height: 684 },
                    { x: 75, y: 2283, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
