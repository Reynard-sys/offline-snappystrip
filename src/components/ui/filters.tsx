type NoneFilter = {
    name: string;
    type: "none";
};

type FilterOverlay = {
    background: string;
    blendMode: GlobalCompositeOperation;
};

type CustomFilter = {
    name: string;
    type: "custom";
    css: string;
    overlay?: FilterOverlay | FilterOverlay[];
    overlays?: FilterOverlay[];
};

type PhotoFilter = NoneFilter | CustomFilter;

const DIGICAM_GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150' viewBox='0 0 150 150'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.78' numOctaves='4' seed='17' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='.38'/%3E%3C/svg%3E") center / 150px 150px repeat`;

export const filters: PhotoFilter[] = [
    {
        name: "None",
        type: "none",
    },
    {
        name: "B&W",
        type: "custom",
        css: "grayscale(1) contrast(1.15) brightness(1.08) saturate(0)",
    },
    {
        name: "Vintage",
        type: "custom",
        css: "sepia(1) saturate(0.7) contrast(1.2) brightness(0.92)",
    },
    {
        name: "Cool Seoul",
        type: "custom",
        css: "brightness(1.12) contrast(0.92) saturate(1.12) sepia(0.04) hue-rotate(6deg)",
        overlays: [
            {
                background: "linear-gradient(180deg, rgba(170, 190, 255, 0.24), transparent 50%)",
                blendMode: "screen",
            },
            {
                background: "radial-gradient(circle at 75% 20%, rgba(220, 190, 255, 0.25), transparent 55%)",
                blendMode: "soft-light",
            },
        ],
    },
    {
        name: "Haze",
        type: "custom",
        css: "sepia(0.6) saturate(1.5) brightness(1.12) contrast(0.85) hue-rotate(-5deg)",
        overlays: [
            {
                background: "radial-gradient(circle at 100% 5%, rgba(255, 205, 120, 0.9), transparent 55%)",
                blendMode: "screen",
            },
            {
                background: "linear-gradient(135deg, rgba(255, 175, 90, 0.35), rgba(180, 110, 50, 0.15))",
                blendMode: "soft-light",
            },
        ],
    },
    {
        name: "Digicam",
        type: "custom",
        css: [
            "brightness(0.9)",
            "contrast(0.72)",
            "saturate(0.82)",
            "sepia(0.26)",
            "hue-rotate(10deg)",
            "blur(0.35px)",
        ].join(" "),
        overlays: [
            {
                background:
                    "linear-gradient(135deg, rgba(96, 118, 70, 0.3), rgba(220, 174, 90, 0.2))",
                blendMode: "color",
            },
            {
                background:
                    "linear-gradient(180deg, rgba(225, 230, 190, 0.15), rgba(190, 170, 110, 0.08))",
                blendMode: "screen",
            },

            {
                background:
                    "radial-gradient(circle at 5% 15%, rgba(255, 255, 245, 0.48), transparent 48%)",
                blendMode: "screen",
            },

            {
                background:
                    "radial-gradient(ellipse at center, transparent 48%, rgba(38, 48, 24, 0.32) 100%)",
                blendMode: "multiply",
            },
            {
                background: DIGICAM_GRAIN,
                blendMode: "overlay",
            },
        ],
    }
];

export const filterNames = filters.map((filter) => filter.name);

export function getFilterByName(name: string) {
    return filters.find((filter) => filter.name === name) ?? filters[0];
}
