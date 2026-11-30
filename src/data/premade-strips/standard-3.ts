import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeStandard3Strip = (
    assetName: string,
    name: string,
    slots: PremadeSlot[]
) => makeStrip("Standard 3", "3strip", assetName, name, 1200, 2800, slots);

export const standard3Strips = [
    makeStandard3Strip("S3D1", "Snappy 1", [
        { x: 65, y: 88, width: 1075, height: 690 },
        { x: 65, y: 818, width: 1075, height: 690 },
        { x: 65, y: 1550, width: 1075, height: 693 },
    ]),
    makeStandard3Strip("S3D2", "Snappy 2", [
        { x: 65, y: 90, width: 1075, height: 690 },
        { x: 65, y: 818, width: 1075, height: 695 },
        { x: 65, y: 1555, width: 1075, height: 690 },
    ]),
    makeStandard3Strip("S3D3", "Neko", [
        { x: 65, y: 90, width: 1162, height: 752, rotation: -2 },
        { x: 40, y: 880, width: 1162, height: 747 },
        { x: 70, y: 1700, width: 1162, height: 747 },
    ]),
    makeStandard3Strip("S3D4", "Frog", [
        { x: 65, y: 270, width: 1075, height: 695 },
        { x: 65, y: 1003, width: 1075, height: 695 },
        { x: 65, y: 1740, width: 1075, height: 695 },
    ]),
    makeStandard3Strip("S3D5", "Arcade", [
        { x: 65, y: 270, width: 1075, height: 695 },
        { x: 65, y: 995, width: 1075, height: 695 },
        { x: 65, y: 1710, width: 1075, height: 695 },
    ]),
    makeStandard3Strip("S3D6", "Aero", [
        { x: 105, y: 220, width: 990, height: 695 },
        { x: 125, y: 980, width: 990, height: 695 },
        { x: 90, y: 1825, width: 1005, height: 695 },
    ]),
    makeStandard3Strip("S3D7", "Gradient", [
        { x: 90, y: 150, width: 1020, height: 695 },
        { x: 90, y: 900, width: 1020, height: 695 },
        { x: 90, y: 1680, width: 1020, height: 695 },
    ]),
    makeStandard3Strip("S3D8", "Market", [
        { x: 120, y: 150, width: 1000, height: 650 },
        { x: 120, y: 930, width: 1000, height: 650 },
        { x: 120, y: 1710, width: 1000, height: 650 },
    ]),
    makeStandard3Strip("S3D9", "Wanted", [
        { x: 65, y: 285, width: 1075, height: 695 },
        { x: 65, y: 1025, width: 1075, height: 695 },
        { x: 65, y: 1775, width: 1075, height: 695 },
    ]),
    makeStandard3Strip("S3D10", "B.Rose", [
        { x: 65, y: 115, width: 1075, height: 695 },
        { x: 65, y: 840, width: 1075, height: 695 },
        { x: 65, y: 1565, width: 1075, height: 695 },
    ]),
    makeStandard3Strip("S3D11", "Stardew", [
        { x: 55, y: 75, width: 1075, height: 695 },
        { x: 55, y: 785, width: 1075, height: 695 },
        { x: 55, y: 1498, width: 1075, height: 695 },
    ]),
    makeStandard3Strip("S3D12", "Snacks", [
        { x: 150, y: 160, width: 1036, height: 740 },
        { x: 40, y: 1150, width: 1036, height: 740 },
        { x: 250, y: 1850, width: 1036, height: 740 },
    ]),
    makeStandard3Strip("S3D13", "Heart", [
        { x: 75, y: 145, width: 1089, height: 710 },
        { x: 75, y: 857, width: 1089, height: 700 },
        { x: 75, y: 1560, width: 1089, height: 700 },
    ]),
    makeStandard3Strip("S3D14", "Cherry", [
        { x: 55, y: 110, width: 1075, height: 695 },
        { x: 55, y: 850, width: 1075, height: 695 },
        { x: 55, y: 1580, width: 1075, height: 700 },
    ]),
    makeStandard3Strip("S3D15", "Heart 2", [
        { x: 75, y: 120, width: 1089, height: 755 },
        { x: 75, y: 872, width: 1089, height: 760 },
        { x: 75, y: 1630, width: 1175, height: 755 },
    ]),
    makeStandard3Strip("S3D16", "xoxo", [
        { x: 105, y: 82, width: 1000, height: 755 },
        { x: 105, y: 897, width: 1000, height: 760 },
        { x: 105, y: 1707, width: 1000, height: 755 },
    ]),
];