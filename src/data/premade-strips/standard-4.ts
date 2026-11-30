import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeStandard4Strip = (
    assetName: string,
    name: string,
    slots: PremadeSlot[]) =>
    makeStrip("Standard 4", "4strip", assetName, name, 1200, 3600, slots);

export const standard4Strips = [
    makeStandard4Strip("S4D1", "Snappy 1", [
        { x: 60, y: 90, width: 1075, height: 695 },
        { x: 60, y: 820, width: 1075, height: 695 },
        { x: 60, y: 1555, width: 1075, height: 695 },
        { x: 60, y: 2290, width: 1075, height: 695 },
    ]),
    makeStandard4Strip("S4D2", "Snappy 2", [
        { x: 60, y: 90, width: 1075, height: 695 },
        { x: 60, y: 820, width: 1075, height: 695 },
        { x: 60, y: 1555, width: 1075, height: 695 },
        { x: 60, y: 2290, width: 1075, height: 695 },
    ]),
    makeStandard4Strip("S4D3", "Neko", [
        { x: 75, y: 130, width: 1064, height: 684 },
        { x: 75, y: 885, width: 1064, height: 684 },
        { x: 75, y: 1640, width: 1064, height: 684 },
        { x: 75, y: 2390, width: 1064, height: 684 },
    ]),
    makeStandard4Strip("S4D4", "Frog", [
        { x: 70, y: 235, width: 1075, height: 695 },
        { x: 70, y: 970, width: 1075, height: 695 },
        { x: 70, y: 1715, width: 1075, height: 695 },
        { x: 70, y: 2455, width: 1075, height: 695 },
    ]),
    makeStandard4Strip("S4D5", "Arcade", [
        { x: 70, y: 245, width: 1075, height: 695 },
        { x: 70, y: 970, width: 1075, height: 695 },
        { x: 70, y: 1700, width: 1075, height: 695 },
        { x: 70, y: 2420, width: 1075, height: 695 },
    ]),
    makeStandard4Strip("S4D6", "Aero", [
        { x: 100, y: 200, width: 1000, height: 695 },
        { x: 110, y: 970, width: 1010, height: 695 },
        { x: 95, y: 1800, width: 1000, height: 695 },
        { x: 95, y: 2630, width: 1020, height: 695 },
    ]),
    makeStandard4Strip("S4D7", "Gradient", [
        { x: 90, y: 160, width: 1020, height: 695 },
        { x: 90, y: 940, width: 1020, height: 695 },
        { x: 90, y: 1700, width: 1020, height: 695 },
        { x: 90, y: 2450, width: 1020, height: 695 },
    ]),
    makeStandard4Strip("S4D8", "Market", [
        { x: 130, y: 160, width: 950, height: 695 },
        { x: 130, y: 940, width: 950, height: 695 },
        { x: 130, y: 1700, width: 950, height: 695 },
        { x: 130, y: 2450, width: 950, height: 695 },
    ]),
    makeStandard4Strip("S4D9", "Wanted", [
        { x: 70, y: 280, width: 1064, height: 684 },
        { x: 70, y: 1005, width: 1064, height: 684 },
        { x: 70, y: 1735, width: 1064, height: 684 },
        { x: 70, y: 2455, width: 1064, height: 684 },
    ]),
    makeStandard4Strip("S4D10", "B.Rose", [
        { x: 67, y: 95, width: 1075, height: 700 },
        { x: 67, y: 835, width: 1075, height: 695 },
        { x: 67, y: 1570, width: 1075, height: 695 },
        { x: 67, y: 2300, width: 1075, height: 700 },
    ]),
    makeStandard4Strip("S4D11", "Stardew", [
        { x: 62, y: 135, width: 1075, height: 695 },
        { x: 67, y: 855, width: 1075, height: 695 },
        { x: 67, y: 1580, width: 1075, height: 695 },
        { x: 67, y: 2300, width: 1075, height: 695 },
    ]),
    makeStandard4Strip("S4D12", "Snacks", [
        { x: 160, y: 160, width: 1036, height: 700 },
        { x: 70, y: 1170, width: 1036, height: 700 },
        { x: 230, y: 1880, width: 1036, height: 700 },
        { x: 20, y: 2640, width: 1036, height: 700 },
    ]),
    makeStandard4Strip("S4D13", "Heart", [
        { x: 100, y: 140, width: 1089, height: 710 },
        { x: 100, y: 870, width: 1089, height: 710 },
        { x: 100, y: 1595, width: 1089, height: 710 },
        { x: 100, y: 2325, width: 1089, height: 710 },
    ]),
    makeStandard4Strip("S4D14", "Cherry", [
        { x: 62, y: 95, width: 1075, height: 700 },
        { x: 62, y: 835, width: 1075, height: 700 },
        { x: 62, y: 1570, width: 1075, height: 700 },
        { x: 62, y: 2300, width: 1075, height: 700 },
    ]),
    makeStandard4Strip("S4D15", "Heart 2", [
        { x: 82, y: 175, width: 1089, height: 755 },
        { x: 82, y: 930, width: 1089, height: 755 },
        { x: 82, y: 1685, width: 1089, height: 755 },
        { x: 82, y: 2440, width: 1089, height: 755 },
    ]),
    makeStandard4Strip("S4D16", "xoxo", [
        { x: 105, y: 145, width: 1000, height: 695 },
        { x: 105, y: 955, width: 1000, height: 695 },
        { x: 105, y: 1767, width: 1000, height: 695 },
        { x: 105, y: 2567, width: 1000, height: 695 },
    ]),
];