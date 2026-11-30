import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "10";

export const awsCampaign: CollabCampaign = {
    id: collabId,
    name: "AWS Successors Bootcamp",
    buttonImageSrc: "/collab/ui/aws.webp",
    enabled: true,
    startsAt: "2026-11-24T00:00:00+08:00",
    endsAt: "2026-11-26T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "10C1IG",
                "Successors Bootcamp 2026",
                2160,
                3840,
                [
                    { x: 199, y: 253, width: 1766, height: 993.38 },
                    { x: 199, y: 1292, width: 1766, height: 993.38 },
                    { x: 199, y: 2329, width: 1766, height: 993.38 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "10C13",
                "AWS Successors Bootcamp 2026",
                1200,
                2800,
                [
                    { x: 70, y: 185, width: 1064, height: 684 },
                    { x: 70, y: 927, width: 1064, height: 684 },
                    { x: 70, y: 1669, width: 1064, height: 684 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "10C14",
                "AWS Successors Bootcamp 2026",
                1200,
                3600,
                [
                    { x: 71, y: 217, width: 1064, height: 684 },
                    { x: 71, y: 960, width: 1064, height: 684 },
                    { x: 71, y: 1704, width: 1064, height: 684 },
                    { x: 71, y: 2445, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
