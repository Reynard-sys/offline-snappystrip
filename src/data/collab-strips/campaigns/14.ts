import { makeCollabStrip } from "../make-collab-strip";
import type { CollabCampaign } from "../types";

const collabId = "14";

export const notionCampaign: CollabCampaign = {
    id: collabId,
    name: "",
    buttonImageSrc: "/collab/ui/notion.webp",
    enabled: true,
    buttonShadow: "shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_#4C1670,inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_#4C1670,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    startsAt: "2026-12-13T00:00:00+08:00",
    endsAt: "2026-12-14T12:00:00+08:00",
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
                "14C14",
                "Notion Ph",
                1200,
                3600,
                [
                    { x: 78, y: 225, width: 1038, height: 668 },
                    { x: 78, y: 945, width: 1038, height: 668 },
                    { x: 78, y: 1670, width: 1038, height: 668 },
                    { x: 78, y: 2395, width: 1038, height: 668 },
                ],
            ),
        ],
    },
};
