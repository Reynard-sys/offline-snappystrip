import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "2";

export const cfbciCampaign: CollabCampaign = {
    id: collabId,
    name: "Snappy x CFBCI",
    buttonImageSrc: "/collab/ui/cfbci.webp",
    buttonShadow: "shadow-[4px_4px_0px_0px_rgba(108,66,0,1.00),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(108,66,0,1.00),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(108,66,0,1.00),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    enabled: true,
    startsAt: "2026-08-16T00:00:00+08:00",
    endsAt: "2026-08-16T23:59:59+08:00",
    stripsByMode: {
        "IG story": [
            makeCollabStrip(
                collabId,
                "IG story",
                "ig",
                "2C1IG",
                "CFBCI 1",
                2160,
                3840,
                [
                    { x: 200, y: 270, width: 1765, height: 1025 },
                    { x: 200, y: 1325, width: 1765, height: 1025 },
                    { x: 200, y: 2375, width: 1765, height: 1025 },
                ],
            ),
        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "2C13",
                "CFBCI 1",
                1200,
                2800,
                [
                    { x: 65, y: 205, width: 1078, height: 693 },
                    { x: 65, y: 935, width: 1078, height: 693 },
                    { x: 65, y: 1670, width: 1078, height: 693 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "2C14",
                "CFBCI 1",
                1200,
                3600,
                [
                    { x: 65, y: 245, width: 1078, height: 693 },
                    { x: 65, y: 977, width: 1078, height: 693 },
                    { x: 65, y: 1708, width: 1078, height: 693 },
                    { x: 65, y: 2443, width: 1078, height: 693 },
                ],
            ),
        ],
    },
};
