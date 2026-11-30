import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "11";

export const netconfCampaign: CollabCampaign = {
    id: collabId,
    name: ".NET CONF 2026",
    buttonImageSrc: "/collab/ui/netconf.webp",
    enabled: true,
    buttonShadow: "shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_#4C1670,inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    startsAt: "2026-11-28T00:00:00+08:00",
    endsAt: "2026-11-29T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "11C1IG",
                ".NET 2026 Conf",
                2160,
                3840,
                [
                    { x: 199, y: 292, width: 1766, height: 1000 },
                    { x: 199, y: 1335, width: 1766, height: 1000 },
                    { x: 199, y: 2375, width: 1766, height: 1000 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "11C13",
                ".NET 2026 Conf",
                1200,
                2800,
                [
                    { x: 68, y: 220, width: 1064, height: 690 },
                    { x: 68, y: 965, width: 1064, height: 690 },
                    { x: 68, y: 1710, width: 1064, height: 690 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "11C14",
                ".NET 2026 Conf",
                1200,
                3600,
                [
                    { x: 68, y: 235, width: 1064, height: 690 },
                    { x: 68, y: 975, width: 1064, height: 690 },
                    { x: 68, y: 1720, width: 1064, height: 690 },
                    { x: 68, y: 2464, width: 1064, height: 690 },
                ],
            ),
        ],
    },
};
