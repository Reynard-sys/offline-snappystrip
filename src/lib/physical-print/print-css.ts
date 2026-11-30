import {
    PHYSICAL_PRINT_SHEETS,
    getPhysicalPrintMargin,
    type PhysicalPrintMode,
    type PhysicalPrintPaperSize,
} from "@/lib/physical-print/layout";

const PAPER_LABELS: Record<PhysicalPrintPaperSize, string> = {
    "4r": "4R",
    "photo-l": "Photo L",
};

export function getPhysicalPrintPaperLabel(paperSize: PhysicalPrintPaperSize): string {
    return PAPER_LABELS[paperSize] ?? paperSize;
}

export function getPhysicalPrintPaperDimensions(paperSize: PhysicalPrintPaperSize): string {
    const sheet = PHYSICAL_PRINT_SHEETS[paperSize];

    return `${sheet.physicalWidth} x ${sheet.physicalHeight}`;
}

export function buildPhysicalPrintCss({
    mode,
    paperSize,
    classNames,
}: {
    mode: PhysicalPrintMode | string;
    paperSize: PhysicalPrintPaperSize;
    classNames: {
        page: string;
        shell: string;
        printOnly: string;
    };
}): string {
    const sheet = PHYSICAL_PRINT_SHEETS[paperSize];
    const w = sheet.physicalWidth;
    const h = sheet.physicalHeight;
    const margin = getPhysicalPrintMargin(mode, paperSize);
    const objectPosition = paperSize === "4r" ? "top left" : "center";

    return [
        `@page {`,
        `  size: ${w} ${h}; /* Enforces exact paper size */`,
        `  margin: ${margin}; /* Injects the perfect hardware bleed */`,
        `}`,
        `@media print {`,
        `  @page {`,
        `    size: ${w} ${h}; /* Enforces exact paper size */`,
        `    margin: ${margin}; /* Injects the perfect hardware bleed */`,
        `  }`,
        `  html, body { width: 100%; height: 100%; margin: 0; padding: 0; background: #fff; }`,
        `  body * { visibility: hidden; }`,
        `  .${classNames.page} { min-height: 0; width: 100%; height: 100%; margin: 0; padding: 0; background: #fff; display: block; overflow: hidden; }`,
        `  .${classNames.shell} { display: none; }`,
        `  .${classNames.printOnly}, .${classNames.printOnly} * { visibility: visible; }`,
        `  .${classNames.printOnly} { display: block; position: fixed; inset: 0; width: 100%; height: 100%; background: #fff; }`,
        `  .${classNames.printOnly} img { display: block; width: 100%; height: 100%; object-fit: contain; object-position: ${objectPosition}; print-color-adjust: exact; -webkit-print-color-adjust: exact; }`,
        `}`,
    ].join("\n");
}
