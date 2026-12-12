import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "13";

export const saturnCampaign: CollabCampaign = {
    id: collabId,
    name: "Saturn Return",
    buttonImageSrc: "/collab/ui/halloween.webp",
    enabled: true,
    buttonShadow: "shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_#4C1670,inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    startsAt: "2026-12-12T00:00:00+08:00",
    endsAt: "2026-12-13T12:00:00+08:00",
    stripsByMode: {
        "IG story": [
        ],
        "Standard 3": [
        ],
        "Standard 4": [
            makeCollabStrip(
                collabId,
                "Standard 4",
                "4strip",
                "13C14",
                "Saturn Return",
                1200,
                3600,
                [
                    { x: 75, y: 205, width: 1050, height: 675 },
                    { x: 75, y: 955, width: 1050, height: 675 },
                    { x: 75, y: 1700, width: 1050, height: 675 },
                    { x: 75, y: 2448, width: 1050, height: 675 },
                ],
            ),
        ],
    },
};
