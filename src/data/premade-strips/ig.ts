import { makeStrip } from "./make-strip";
import type { PremadeSlot } from "./types";

const makeIgStrip = (
    assetName: string,
    name: string,
    slots: PremadeSlot[]
) => makeStrip("IG story", "ig", assetName, name, 2160, 3840, slots);

export const igStrips = [
    makeIgStrip("IGD1", "Snappy 1", [
        { x: 200, y: 185, width: 1760, height: 1000 },
        { x: 200, y: 1245, width: 1760, height: 1000 },
        { x: 200, y: 2300, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD2", "Snappy 2", [
        { x: 200, y: 185, width: 1760, height: 1000 },
        { x: 200, y: 1245, width: 1760, height: 1000 },
        { x: 200, y: 2300, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD3", "Neko", [
        { x: 200, y: 150, width: 1760, height: 1005 },
        { x: 200, y: 1278, width: 1760, height: 1000 },
        { x: 200, y: 2405, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD4", "Frog", [
        { x: 200, y: 330, width: 1760, height: 1000 },
        { x: 200, y: 1370, width: 1760, height: 1000 },
        { x: 200, y: 2405, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD5", "Arcade", [
        { x: 210, y: 318, width: 1770, height: 1000 },
        { x: 210, y: 1380, width: 1770, height: 1000 },
        { x: 210, y: 2435, width: 1770, height: 1000 },
    ]),
    makeIgStrip("IGD6", "Aero", [
        { x: 125, y: 185, width: 1910, height: 1025 },
        { x: 155, y: 1400, width: 1910, height: 1025 },
        { x: 115, y: 2605, width: 1930, height: 1025 },
    ]),
    makeIgStrip("IGD7", "Gradient", [
        { x: 125, y: 185, width: 1910, height: 1025 },
        { x: 125, y: 1347, width: 1910, height: 1025 },
        { x: 125, y: 2520, width: 1910, height: 1025 },
    ]),
    makeIgStrip("IGD8", "Market", [
        { x: 310, y: 115, width: 1625, height: 872, rotation: -6.66 },
        { x: 430, y: 1380, width: 1625, height: 872, rotation: 3.89 },
        { x: 310, y: 2695, width: 1625, height: 872 },
    ]),
    makeIgStrip("IGD9", "Wanted", [
        { x: 200, y: 290, width: 1760, height: 1000 },
        { x: 200, y: 1335, width: 1760, height: 1000 },
        { x: 200, y: 2375, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD10", "B.Rose", [
        { x: 200, y: 150, width: 1760, height: 1005 },
        { x: 200, y: 1275, width: 1760, height: 1000 },
        { x: 200, y: 2397, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD11", "Stardew", [
        { x: 200, y: 130, width: 1760, height: 1005 },
        { x: 200, y: 1170, width: 1760, height: 1005 },
        { x: 200, y: 2210, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD12", "Snacks", [
        { x: 250, y: 300, width: 1760, height: 990 },
        { x: 100, y: 1750, width: 1760, height: 990 },
        { x: 350, y: 2780, width: 1760, height: 990 },
    ]),
    makeIgStrip("IGD13", "Heart", [
        { x: 200, y: 210, width: 1760, height: 990 },
        { x: 200, y: 1235, width: 1760, height: 990 },
        { x: 200, y: 2260, width: 1760, height: 990 },
    ]),
    makeIgStrip("IGD14", "Cherry", [
        { x: 200, y: 110, width: 1760, height: 1005 },
        { x: 200, y: 1190, width: 1760, height: 1000 },
        { x: 200, y: 2305, width: 1760, height: 1000 },
    ]),
    makeIgStrip("IGD15", "Heart 2", [
        { x: 200, y: 205, width: 1824, height: 1040 },
        { x: 200, y: 1244, width: 1824, height: 1035 },
        { x: 200, y: 2280, width: 1824, height: 1030 },
    ]),
    makeIgStrip("IGD16", "xoxo", [
        { x: 245, y: 190, width: 1675, height: 905 },
        { x: 245, y: 1365, width: 1675, height: 905 },
        { x: 245, y: 2540, width: 1675, height: 905 },
    ]),
]
