import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "12";

export const dismissaltimeCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/time.webp",
    enabled: true,
    buttonShadow: "shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_#4C1670,inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    startsAt: "2026-12-06T00:00:00+08:00",
    endsAt: "2026-12-07T12:00:00+08:00",
    stripsByMode: {
        "IG story": [

        ],
        "Standard 3": [
            makeCollabStrip(
                collabId,
                "Standard 3",
                "3strip",
                "12C13",
                "Dismissal Time",
                1200,
                2800,
                [
                    { x: 68, y: 170, width: 1057.3, height: 678.86 },
                    { x: 68, y: 880, width: 1057.3, height: 678.86 },
                    { x: 68, y: 1595, width: 1057.3, height: 678.86 },
                ],
            ),
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "12C14",
                "Dismissal Time",
                1200,
                3600,
                [
                    { x: 71, y: 175, width: 1064, height: 684 },
                    { x: 71, y: 900, width: 1064, height: 684 },
                    { x: 71, y: 1630, width: 1064, height: 684 },
                    { x: 71, y: 2355, width: 1064, height: 684 },
                ],
            ),
        ],
    },
};
