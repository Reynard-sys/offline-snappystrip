import { getFilterByName } from "@/components/ui/filters";
import { createObjectUrl } from "@/lib/object-url";

const FILTER_MAX_DIMENSION = 1280;
const FILTER_OUTPUT_TYPE = "image/jpeg";
const FILTER_OUTPUT_QUALITY = 0.9;

const RADIAL_GRADIENT_PATTERN =
    /^radial-gradient\(circle at (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%,\s*(rgba?\([^)]+\)),\s*transparent (\d+(?:\.\d+)?)%\)$/;
const LINEAR_GRADIENT_PATTERN =
    /^linear-gradient\((\d+(?:\.\d+)?)deg,\s*(rgba?\([^)]+\)),\s*(rgba?\([^)]+\))\)$/;

type ColorAdjustments = {
    brightness?: number;
    contrast?: number;
    grayscale?: number;
    hueRotate?: number;
    saturate?: number;
    sepia?: number;
};

const FILTER_COLOR_ADJUSTMENTS: Record<string, ColorAdjustments> = {
    "B&W": {
        brightness: 1.08,
        contrast: 1.15,
        grayscale: 1,
        saturate: 0,
    },
    Vintage: {
        brightness: 0.92,
        contrast: 1.2,
        saturate: 0.7,
        sepia: 1,
    },
    "Cool Seoul": {
        brightness: 1.12,
        contrast: 0.92,
        hueRotate: 6,
        saturate: 1.12,
        sepia: 0.04,
    },
    Haze: {
        brightness: 1.12,
        contrast: 0.85,
        hueRotate: -5,
        saturate: 1.5,
        sepia: 0.6,
    },
    Bloom: {
        brightness: 1.1,
        contrast: 1.05,
        hueRotate: -9,
        saturate: 1.45,
        sepia: 0.08,
    },
};

function loadImage(src: string) {
    return new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });
}

function getScaledImageSize(width: number, height: number) {
    const largestSide = Math.max(width, height);

    if (largestSide <= FILTER_MAX_DIMENSION) {
        return { width, height };
    }

    const scale = FILTER_MAX_DIMENSION / largestSide;

    return {
        width: Math.round(width * scale),
        height: Math.round(height * scale),
    };
}

function canvasToObjectUrl(
    canvas: HTMLCanvasElement,
    type = FILTER_OUTPUT_TYPE,
    quality = FILTER_OUTPUT_QUALITY,
) {
    return new Promise<string>((resolve) => {
        canvas.toBlob(
            (blob) => {
                resolve(blob ? createObjectUrl(blob) : canvas.toDataURL(type, quality));
            },
            type,
            quality,
        );
    });
}

export function waitForNextFrame() {
    return new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
    });
}

function clampColor(value: number) {
    return Math.min(255, Math.max(0, value));
}

function applyContrast(value: number, contrast: number) {
    return (value - 128) * contrast + 128;
}

function rgbToHsl(red: number, green: number, blue: number) {
    const r = red / 255;
    const g = green / 255;
    const b = blue / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lightness = (max + min) / 2;

    if (max === min) {
        return { hue: 0, saturation: 0, lightness };
    }

    const delta = max - min;
    const saturation = lightness > 0.5
        ? delta / (2 - max - min)
        : delta / (max + min);
    let hue = 0;

    if (max === r) {
        hue = (g - b) / delta + (g < b ? 6 : 0);
    } else if (max === g) {
        hue = (b - r) / delta + 2;
    } else {
        hue = (r - g) / delta + 4;
    }

    return {
        hue: hue * 60,
        saturation,
        lightness,
    };
}

function hueToRgb(p: number, q: number, t: number) {
    let nextT = t;

    if (nextT < 0) nextT += 1;
    if (nextT > 1) nextT -= 1;
    if (nextT < 1 / 6) return p + (q - p) * 6 * nextT;
    if (nextT < 1 / 2) return q;
    if (nextT < 2 / 3) return p + (q - p) * (2 / 3 - nextT) * 6;

    return p;
}

function hslToRgb(hue: number, saturation: number, lightness: number) {
    const normalizedHue = (((hue % 360) + 360) % 360) / 360;

    if (saturation === 0) {
        const gray = lightness * 255;
        return { red: gray, green: gray, blue: gray };
    }

    const q = lightness < 0.5
        ? lightness * (1 + saturation)
        : lightness + saturation - lightness * saturation;
    const p = 2 * lightness - q;

    return {
        red: hueToRgb(p, q, normalizedHue + 1 / 3) * 255,
        green: hueToRgb(p, q, normalizedHue) * 255,
        blue: hueToRgb(p, q, normalizedHue - 1 / 3) * 255,
    };
}

function applySaturationAndHue(
    red: number,
    green: number,
    blue: number,
    saturationMultiplier: number,
    hueRotation: number,
) {
    const hsl = rgbToHsl(red, green, blue);

    return hslToRgb(
        hsl.hue + hueRotation,
        Math.min(1, Math.max(0, hsl.saturation * saturationMultiplier)),
        hsl.lightness,
    );
}

function applyColorAdjustments(imageData: ImageData, adjustments: ColorAdjustments) {
    const data = imageData.data;
    const brightness = adjustments.brightness ?? 1;
    const contrast = adjustments.contrast ?? 1;
    const grayscale = adjustments.grayscale ?? 0;
    const hueRotate = adjustments.hueRotate ?? 0;
    const saturate = adjustments.saturate ?? 1;
    const sepia = adjustments.sepia ?? 0;

    for (let index = 0; index < data.length; index += 4) {
        let red = data[index];
        let green = data[index + 1];
        let blue = data[index + 2];

        if (grayscale > 0) {
            const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;

            red = red * (1 - grayscale) + luminance * grayscale;
            green = green * (1 - grayscale) + luminance * grayscale;
            blue = blue * (1 - grayscale) + luminance * grayscale;
        }

        if (sepia > 0) {
            const sepiaRed = red * 0.393 + green * 0.769 + blue * 0.189;
            const sepiaGreen = red * 0.349 + green * 0.686 + blue * 0.168;
            const sepiaBlue = red * 0.272 + green * 0.534 + blue * 0.131;

            red = red * (1 - sepia) + sepiaRed * sepia;
            green = green * (1 - sepia) + sepiaGreen * sepia;
            blue = blue * (1 - sepia) + sepiaBlue * sepia;
        }

        if (saturate !== 1 || hueRotate !== 0) {
            const adjusted = applySaturationAndHue(red, green, blue, saturate, hueRotate);

            red = adjusted.red;
            green = adjusted.green;
            blue = adjusted.blue;
        }

        red = applyContrast(red * brightness, contrast);
        green = applyContrast(green * brightness, contrast);
        blue = applyContrast(blue * brightness, contrast);

        data[index] = clampColor(red);
        data[index + 1] = clampColor(green);
        data[index + 2] = clampColor(blue);
    }

    return imageData;
}

export function getCanvasFilterStyle(filterName: string) {
    const filter = getFilterByName(filterName);

    return filter.type === "custom" ? filter.css : "none";
}

export function applyFilterColorAdjustments(imageData: ImageData, filterName: string) {
    const filter = getFilterByName(filterName);
    const adjustments = FILTER_COLOR_ADJUSTMENTS[filter.name];

    return adjustments ? applyColorAdjustments(imageData, adjustments) : imageData;
}

export function hasFilterColorAdjustments(filterName: string) {
    const filter = getFilterByName(filterName);

    return Boolean(FILTER_COLOR_ADJUSTMENTS[filter.name]);
}

function getFilterOverlays(filterName: string) {
    const filter = getFilterByName(filterName);

    if (filter.type === "none") return [];

    return filter.overlays ?? (
        filter.overlay
            ? Array.isArray(filter.overlay)
                ? filter.overlay
                : [filter.overlay]
            : []
    );
}

function drawOverlay(
    ctx: CanvasRenderingContext2D,
    overlay: {
        background: string;
        blendMode: GlobalCompositeOperation;
    },
    x: number,
    y: number,
    width: number,
    height: number,
) {
    const radialGradientMatch = overlay.background.match(RADIAL_GRADIENT_PATTERN);
    const linearGradientMatch = overlay.background.match(LINEAR_GRADIENT_PATTERN);
    let fillStyle: CanvasGradient | string | null = null;

    if (radialGradientMatch) {
        const [, xPercent, yPercent, color, transparentStopPercent] = radialGradientMatch;
        const centerX = x + width * (Number(xPercent) / 100);
        const centerY = y + height * (Number(yPercent) / 100);
        const radius = Math.max(width, height);
        const transparentStop = Math.min(1, Math.max(0, Number(transparentStopPercent) / 100));
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);

        gradient.addColorStop(0, color);
        gradient.addColorStop(transparentStop, "rgba(255, 255, 255, 0)");
        gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
        fillStyle = gradient;
    }

    if (linearGradientMatch) {
        const [, angle, startColor, endColor] = linearGradientMatch;
        const radians = (Number(angle) - 90) * (Math.PI / 180);
        const halfLength = Math.abs(width * Math.cos(radians)) + Math.abs(height * Math.sin(radians));
        const centerX = x + width / 2;
        const centerY = y + height / 2;
        const offsetX = Math.cos(radians) * halfLength / 2;
        const offsetY = Math.sin(radians) * halfLength / 2;
        const gradient = ctx.createLinearGradient(
            centerX - offsetX,
            centerY - offsetY,
            centerX + offsetX,
            centerY + offsetY,
        );

        gradient.addColorStop(0, startColor);
        gradient.addColorStop(1, endColor);
        fillStyle = gradient;
    }

    if (!fillStyle) return;

    ctx.save();
    ctx.globalCompositeOperation = overlay.blendMode;
    ctx.fillStyle = fillStyle;
    ctx.fillRect(x, y, width, height);
    ctx.restore();
}

export function drawFilterOverlays(
    ctx: CanvasRenderingContext2D,
    filterName: string,
    x: number,
    y: number,
    width: number,
    height: number,
) {
    getFilterOverlays(filterName).forEach((overlay) => {
        drawOverlay(ctx, overlay, x, y, width, height);
    });
}

export async function applyImageFilter(imageSrc: string, filterName: string) {
    const filter = getFilterByName(filterName);

    if (filter.type === "none") {
        return imageSrc;
    }

    const image = await loadImage(imageSrc);
    const scaledSize = getScaledImageSize(image.naturalWidth, image.naturalHeight);

    const canvas = document.createElement("canvas");
    canvas.width = scaledSize.width;
    canvas.height = scaledSize.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) return imageSrc;

    if (filter.type === "custom") {
        const filterableCtx = ctx as CanvasRenderingContext2D & { filter: string };
        filterableCtx.filter = filter.css;
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        filterableCtx.filter = "none";
    } else {
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }

    drawFilterOverlays(ctx, filterName, 0, 0, canvas.width, canvas.height);

    return canvasToObjectUrl(canvas);
}
