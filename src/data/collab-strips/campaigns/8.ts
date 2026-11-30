import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "8";

export const halloweenCampaign: CollabCampaign = {
    id: collabId,
    name: "Halloween",
    buttonImageSrc: "/collab/ui/halloween.webp",
    enabled: true,
    startsAt: "2026-10-30T00:00:00+08:00",
    endsAt: "2026-11-02T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "8C1IG",
                "Trick or Treats",
                2160,
                3840,
                [
                    { x: 120, y: 155, width: 1920, height: 1070 },
                    { x: 120, y: 1220, width: 1920, height: 1070 },
                    { x: 120, y: 2290, width: 1920, height: 1070 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "8C13",
                "Trick or Treats",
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
                "8C14",
                "Trick or Treats",
                1200,
                3600,
                [
                    { x: 75, y: 115, width: 1064, height: 690 },
                    { x: 75, y: 835, width: 1064, height: 690 },
                    { x: 75, y: 1560, width: 1064, height: 690 },
                    { x: 75, y: 2285, width: 1064, height: 690 },
                ],
            ),
        ],
    },
};
