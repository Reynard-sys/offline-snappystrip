// ─── Paper sizes ─────────────────────────────────────────────────────────────

export type PhysicalPrintPaperSize = "4r" | "photo-l";

export const DEFAULT_PHYSICAL_PRINT_PAPER_SIZE: PhysicalPrintPaperSize = "4r";

export const PHYSICAL_PRINT_SHEETS = {
    "4r": {
        // 100 mm × 148 mm at 300 DPI
        // width : 100 / 25.4 * 300 = 1181 px
        // height: 148 / 25.4 * 300 = 1748 px
        width: 1181,
        height: 1748,
        physicalWidth: "100mm",
        physicalHeight: "148mm",
        label: "4R (100×148 mm)",
    },
    "photo-l": {
        // 89 mm × 119 mm at 300 DPI
        // width : 89  / 25.4 * 300 = 1051 px
        // height: 119 / 25.4 * 300 = 1406 px
        width: 1051,
        height: 1406,
        physicalWidth: "89mm",
        physicalHeight: "119mm",
        label: "Photo L (89×119 mm)",
    },
} as const;

/** @deprecated use PHYSICAL_PRINT_SHEETS[DEFAULT_PHYSICAL_PRINT_PAPER_SIZE] — kept for callers not yet migrated */
export const PHYSICAL_PRINT_SHEET = PHYSICAL_PRINT_SHEETS[DEFAULT_PHYSICAL_PRINT_PAPER_SIZE];

// ─── Strip modes ──────────────────────────────────────────────────────────────

export type PhysicalPrintMode = "Standard 3" | "Standard 4" | "IG story";

export type PhysicalPrintPlacement = {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: 90 | -90 | 180 | 270;
};

export type PhysicalPrintSheet = (typeof PHYSICAL_PRINT_SHEETS)[PhysicalPrintPaperSize];

export type PhysicalPrintLayout = {
    mode: PhysicalPrintMode;
    paperSize: PhysicalPrintPaperSize;
    sheet: PhysicalPrintSheet;
    placements: PhysicalPrintPlacement[];
};

// ─── Layout tables ────────────────────────────────────────────────────────────

const LAYOUTS: Record<PhysicalPrintPaperSize, Record<PhysicalPrintMode, PhysicalPrintLayout>> = {
    // ── 4R / 6in (100×148 mm → 1181×1748 px at 300 DPI) ───────────────────────
    // Calibrated for Canon SELPHY CP1500 + KP-108IN with macOS "Postcard (Borderless)":
    //   safe area on canvas: x = 28..1153 (1125 px, ~2.5 mm L/R bleed), y = 50..1691 (1641 px, ~4.2 mm top / ~4.8 mm bottom bleed)
    "4r": {
        // Standard 3: source 600×1400 (3:7), upright (no rotation), 2 copies side by side maximizing safe width (1125px),
        //   width = 562px each (x = 28, 590 → right 1152px), height = 562 * (1400/600) = 1311px, pushed to top y = 50 (bottom 1361px)
        "Standard 3": {
            mode: "Standard 3",
            paperSize: "4r",
            sheet: PHYSICAL_PRINT_SHEETS["4r"],
            placements: [
                { x: 28, y: 50, width: 562, height: 1311 },
                { x: 590, y: 50, width: 562, height: 1311 },
            ],
        },
        // Standard 4: source 600×1800 (1:3), 2 strips side by side maximizing safe width (1125px) so there is no right gap,
        //   width = 562px each (x = 28, 590 → right 1152px), height = 562 * 3 = 1686px (exact 1:3),
        //   45px taller than safe height (1641px), split evenly across top/bottom cuttable border:
        //   y = 50 - 22 = 28 (22px top overlap), bottom = 1714 (23px bottom overlap past 1691)
        "Standard 4": {
            mode: "Standard 4",
            paperSize: "4r",
            sheet: PHYSICAL_PRINT_SHEETS["4r"],
            placements: [
                { x: 28, y: 28, width: 562, height: 1686 },
                { x: 590, y: 28, width: 562, height: 1686 },
            ],
        },
        // IG story: source 1080×1920 (9:16), rotated 90° clockwise, 3 copies filling safe height 1641px (y = 50..1691),
        //   slot height = 1641 / 3 = 547px, width = 547 * (1920/1080) = 972px, pushed left at x = 28 (gap on right only)
        "IG story": {
            mode: "IG story",
            paperSize: "4r",
            sheet: PHYSICAL_PRINT_SHEETS["4r"],
            placements: [
                { x: 28, y: 50, width: 972, height: 547, rotation: 90 },
                { x: 28, y: 597, width: 972, height: 547, rotation: 90 },
                { x: 28, y: 1144, width: 972, height: 547, rotation: 90 },
            ],
        },
    },
    // ── Photo L (1051×1406 px) ────────────────────────────────────────────────
    "photo-l": {
        // Standard 3: source 600×1400, fit by width (525px), centred vertically
        //   h = 525 * (1400/600) = 1225   y = (1406 - 1225) / 2 = 90
        "Standard 3": {
            mode: "Standard 3",
            paperSize: "photo-l",
            sheet: PHYSICAL_PRINT_SHEETS["photo-l"],
            placements: [
                { x: 0, y: 90, width: 525, height: 1225 },
                { x: 525, y: 90, width: 525, height: 1225 },
            ],
        },
        // Standard 4: source 600×1800, height reduced by 0.4cm to 115mm (1358px), centered
        //   w = 1358 / 3 = 453px, 2 strips = 906px, x_offset = (1051 - 906) / 2 = 72, y_offset = (1406 - 1358) / 2 = 24
        "Standard 4": {
            mode: "Standard 4",
            paperSize: "photo-l",
            sheet: PHYSICAL_PRINT_SHEETS["photo-l"],
            placements: [
                { x: 72, y: 24, width: 453, height: 1358 },
                { x: 525, y: 24, width: 453, height: 1358 },
            ],
        },
        // IG story: source 1080×1920, rotated 90°, max width of L paper (1051px),
        //   height = 1051 * (9/16) = 591px, 2 copies stacked (total height 1182px), centered vertically
        //   y_offset = (1406 - 1182) / 2 = 112
        "IG story": {
            mode: "IG story",
            paperSize: "photo-l",
            sheet: PHYSICAL_PRINT_SHEETS["photo-l"],
            placements: [
                { x: 0, y: 112, width: 1051, height: 591, rotation: 90 },
                { x: 0, y: 703, width: 1051, height: 591, rotation: 90 },
            ],
        },
    },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function isPhysicalPrintMode(mode: string): mode is PhysicalPrintMode {
    return mode === "Standard 3" || mode === "Standard 4" || mode === "IG story";
}

export function isPhysicalPrintPaperSize(size: string): size is PhysicalPrintPaperSize {
    return size === "4r" || size === "photo-l";
}

export function getPhysicalPrintLayout(
    mode: PhysicalPrintMode,
    paperSize: PhysicalPrintPaperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
): PhysicalPrintLayout {
    return LAYOUTS[paperSize][mode];
}

export function getPhysicalPrintMargin(
    mode: PhysicalPrintMode | string,
    paperSize: PhysicalPrintPaperSize = DEFAULT_PHYSICAL_PRINT_PAPER_SIZE,
): string {
    if (paperSize === "4r") {
        return "0";
    }
    const normalized = mode.trim().toLowerCase();
    if (normalized === "standard 4" || normalized === "standard4") {
        return "0.14in";
    }
    // Standard 3, IG story, or IG on Photo L: 0.14in on left & right, 0 on top & bottom
    return "0 0.14in";
}

