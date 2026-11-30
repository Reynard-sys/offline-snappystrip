import { HEART_FRAME_PATHS } from "@/components/ui/heart-frame";
import { STAR_FRAME_PATHS } from "@/components/ui/star-frame";
import type { PremadeSlot, PremadeStrip } from "@/data/premade-strips";
import {
    drawFilterOverlays,
    getCanvasFilterStyle,
} from "@/lib/apply-image-filter";
import { createObjectUrl } from "@/lib/object-url";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type {
    CapturedVideoClip,
    CustomStripConfig,
    CustomStripSlot,
    FinalStripConfig,
} from "@/stores/photobooth-session-store";

type StripSpec = {
    width: number;
    height: number;
    frameWidth: number;
    frameAspectRatio: number;
    previewWidth: number;
};

type FrameShape = "Basic" | "Heart" | "Square" | "Circle" | "Star";

type FrameLayout = {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    shape: string;
};

type FilterScratchCanvas = {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
};

type RenderStripVideoInput = {
    finalStripConfig: FinalStripConfig;
    selectedMode: string;
    selectedFilter?: string;
    premadeStrip: PremadeStrip | null;
    photos: string[];
    videoClips: CapturedVideoClip[];
    targetDurationMs?: number;
    fps?: number;
};

export type RenderedStripVideo = {
    url: string;
    blob: Blob;
    mimeType: string;
    filename: string;
    sizeBytes: number;
};

const STRIP_SPECS: Record<string, StripSpec> = {
    "IG story": {
        width: 1080,
        height: 1920,
        frameWidth: 924.44,
        frameAspectRatio: 16 / 9,
        previewWidth: 228,
    },
    "Standard 3": {
        width: 600,
        height: 1400,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 190,
    },
    "Standard 4": {
        width: 600,
        height: 1800,
        frameWidth: 518,
        frameAspectRatio: 14 / 9,
        previewWidth: 148,
    },
};

const DEFAULT_STRIP_SPEC = STRIP_SPECS["IG story"];
const FRAME_TOP_GAP = 80;
const FRAME_GAP = 40;
const FRAME_RADIUS = 8;
const MIN_BORDER_THICKNESS = 0;
const MAX_BORDER_THICKNESS = 5;
const BASE_FRAME_WIDTH_VALUE = 5;
const FRAME_WIDTH_SCALE_STEP = 0.05;
const DEFAULT_OUTPUT_FPS = 30;
const VIDEO_OUTPUT_MAX_DIMENSION = 720;
const TARGET_OUTPUT_VIDEO_BYTES = 3.2 * 1024 * 1024;
const MAX_OUTPUT_VIDEO_BYTES = 3.65 * 1024 * 1024;
const MIN_OUTPUT_VIDEO_BITS_PER_SECOND = 700_000;
const MAX_OUTPUT_VIDEO_BITS_PER_SECOND = 6_000_000;
const VIDEO_FILTER_SCRATCH_MAX_DIMENSION = 360;
const MAX_REALTIME_FRAME_GAP_MS = 250;
const MIN_REALTIME_CAPTURE_RATIO = 0.8;
const OUTPUT_MP4_CODEC = "avc1.42001f";
const OUTPUT_VIDEO_MIME_TYPES = [
    'video/mp4;codecs="avc1.42E01E"',
    "video/mp4;codecs=avc1.42E01E",
    'video/mp4;codecs="avc1"',
    "video/mp4;codecs=avc1",
    'video/mp4;codecs="h264"',
    "video/mp4;codecs=h264",
    "video/mp4",
];

const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();

        if (/^https?:\/\//i.test(src)) {
            image.crossOrigin = "anonymous";
            image.referrerPolicy = "no-referrer";
        }

        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const loadVideo = (src: string) =>
    new Promise<HTMLVideoElement>((resolve, reject) => {
        const video = document.createElement("video");
        let hasMetadata = false;
        let hasData = false;

        const resolveWhenReady = () => {
            if (hasMetadata && hasData) resolve(video);
        };

        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        video.onloadedmetadata = () => {
            hasMetadata = true;
            resolveWhenReady();
        };
        video.onloadeddata = () => {
            hasData = true;
            resolveWhenReady();
        };
        video.onerror = () => reject(new Error("Could not load captured video clip."));
        video.src = src;
        video.load();
    });

const getOutputRecorderMimeType = () => {
    if (typeof MediaRecorder === "undefined") return "";

    return OUTPUT_VIDEO_MIME_TYPES.find((mimeType) => MediaRecorder.isTypeSupported(mimeType)) ?? "";
};

const getContainerMimeType = (mimeType: string) =>
    mimeType.split(";")[0]?.trim().toLowerCase() || "video/mp4";

const getOutputFilename = () => "snapstrip-video.mp4";

const getTargetOutputBitrate = (
    durationMs: number,
    targetOutputBytes = TARGET_OUTPUT_VIDEO_BYTES,
) => {
    const durationSeconds = Math.max(1, durationMs / 1000);
    const targetBitsPerSecond = (targetOutputBytes * 8) / durationSeconds;

    return Math.round(Math.min(
        MAX_OUTPUT_VIDEO_BITS_PER_SECOND,
        Math.max(MIN_OUTPUT_VIDEO_BITS_PER_SECOND, targetBitsPerSecond),
    ));
};

const getEvenCanvasSize = (size: number) => Math.max(2, Math.round(size / 2) * 2);

const getVideoOutputCanvasSize = (width: number, height: number) => {
    const scale = Math.min(1, VIDEO_OUTPUT_MAX_DIMENSION / Math.max(width, height));

    return {
        width: getEvenCanvasSize(width * scale),
        height: getEvenCanvasSize(height * scale),
    };
};

const getFrameShape = (shape?: string): FrameShape => {
    switch (shape) {
        case "Heart":
            return "Heart";
        case "Square":
            return "Square";
        case "Circle":
            return "Circle";
        case "Star":
            return "Star";
        default:
            return "Basic";
    }
};

const createRoundedRectPath = (
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    const resolvedRadius = Math.min(radius, width / 2, height / 2);
    const path = new Path2D();

    path.moveTo(x + resolvedRadius, y);
    path.lineTo(x + width - resolvedRadius, y);
    path.quadraticCurveTo(x + width, y, x + width, y + resolvedRadius);
    path.lineTo(x + width, y + height - resolvedRadius);
    path.quadraticCurveTo(x + width, y + height, x + width - resolvedRadius, y + height);
    path.lineTo(x + resolvedRadius, y + height);
    path.quadraticCurveTo(x, y + height, x, y + height - resolvedRadius);
    path.lineTo(x, y + resolvedRadius);
    path.quadraticCurveTo(x, y, x + resolvedRadius, y);
    path.closePath();

    return path;
};

const createOvalPath = (x: number, y: number, width: number, height: number) => {
    const path = new Path2D();

    path.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    path.closePath();

    return path;
};

const createHeartPath = (x: number, y: number, width: number, height: number) => {
    const heartSpec =
        width > HEART_FRAME_PATHS.standard.width
            ? HEART_FRAME_PATHS["IG story"]
            : HEART_FRAME_PATHS.standard;
    const path = new Path2D(heartSpec.path);
    const matrix = new DOMMatrix()
        .translate(x, y)
        .scale(width / heartSpec.width, height / heartSpec.height);
    const transformedPath = new Path2D();

    transformedPath.addPath(path, matrix);

    return transformedPath;
};

const createStarPath = (x: number, y: number, width: number, height: number) => {
    const starSpec =
        width > STAR_FRAME_PATHS.standard.width
            ? STAR_FRAME_PATHS["IG story"]
            : STAR_FRAME_PATHS.standard;
    const path = new Path2D(starSpec.path);
    const matrix = new DOMMatrix()
        .translate(x, y)
        .scale(width / starSpec.width, height / starSpec.height);
    const transformedPath = new Path2D();

    transformedPath.addPath(path, matrix);

    return transformedPath;
};

const createFramePath = (
    shape: FrameShape,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
) => {
    if (shape === "Circle") return createOvalPath(x, y, width, height);
    if (shape === "Heart") return createHeartPath(x, y, width, height);
    if (shape === "Star") return createStarPath(x, y, width, height);

    return createRoundedRectPath(x, y, width, height, radius);
};

const drawMediaCover = (
    ctx: CanvasRenderingContext2D,
    media: HTMLImageElement | HTMLVideoElement,
    x: number,
    y: number,
    width: number,
    height: number,
    mirrorHorizontal = false,
) => {
    const naturalWidth =
        media instanceof HTMLVideoElement
            ? media.videoWidth || width
            : media.naturalWidth || width;
    const naturalHeight =
        media instanceof HTMLVideoElement
            ? media.videoHeight || height
            : media.naturalHeight || height;
    const sourceAspect = naturalWidth / naturalHeight;
    const targetAspect = width / height;

    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = naturalWidth;
    let sourceHeight = naturalHeight;

    if (sourceAspect > targetAspect) {
        sourceWidth = naturalHeight * targetAspect;
        sourceX = (naturalWidth - sourceWidth) / 2;
    } else if (sourceAspect < targetAspect) {
        sourceHeight = naturalWidth / targetAspect;
        sourceY = (naturalHeight - sourceHeight) / 2;
    }

    if (!mirrorHorizontal) {
        ctx.drawImage(media, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
        return;
    }

    ctx.save();
    ctx.translate(x + width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(media, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
    ctx.restore();
};

const getFilterScratchSize = (width: number, height: number) => {
    const roundedWidth = Math.max(1, Math.round(width));
    const roundedHeight = Math.max(1, Math.round(height));
    const largestSide = Math.max(roundedWidth, roundedHeight);

    if (largestSide <= VIDEO_FILTER_SCRATCH_MAX_DIMENSION) {
        return {
            width: roundedWidth,
            height: roundedHeight,
        };
    }

    const scale = VIDEO_FILTER_SCRATCH_MAX_DIMENSION / largestSide;

    return {
        width: Math.max(1, Math.round(roundedWidth * scale)),
        height: Math.max(1, Math.round(roundedHeight * scale)),
    };
};

const drawFilteredMediaCover = (
    ctx: CanvasRenderingContext2D,
    media: HTMLImageElement | HTMLVideoElement,
    x: number,
    y: number,
    width: number,
    height: number,
    filterName: string,
    scratch: FilterScratchCanvas | null,
    mirrorHorizontal = false,
) => {
    if (filterName === "None" || !scratch) {
        drawMediaCover(ctx, media, x, y, width, height, mirrorHorizontal);
        return;
    }

    const { width: scratchWidth, height: scratchHeight } = getFilterScratchSize(width, height);

    if (scratch.canvas.width !== scratchWidth) {
        scratch.canvas.width = scratchWidth;
    }

    if (scratch.canvas.height !== scratchHeight) {
        scratch.canvas.height = scratchHeight;
    }

    const filterStyle = getCanvasFilterStyle(filterName);

    scratch.ctx.clearRect(0, 0, scratchWidth, scratchHeight);
    scratch.ctx.save();
    scratch.ctx.filter = filterStyle;
    drawMediaCover(scratch.ctx, media, 0, 0, scratchWidth, scratchHeight, mirrorHorizontal);
    scratch.ctx.restore();

    drawFilterOverlays(scratch.ctx, filterName, 0, 0, scratchWidth, scratchHeight);
    ctx.drawImage(scratch.canvas, x, y, width, height);
};

const drawCustomStripBackground = (
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    customStrip: CustomStripConfig,
    stripWidth: number,
    stripHeight: number,
) => {
    const naturalWidth = customStrip.stripNaturalWidth || image.naturalWidth;
    const naturalHeight = customStrip.stripNaturalHeight || image.naturalHeight;

    if (naturalWidth <= 0 || naturalHeight <= 0) return;

    const coverScale = Math.max(stripWidth / naturalWidth, stripHeight / naturalHeight);
    const transformScale = customStrip.stripSourcePreviewWidth > 0
        ? stripWidth / customStrip.stripSourcePreviewWidth
        : 1;
    const scale = Math.max(1, customStrip.stripTransform.scale);
    const width = naturalWidth * coverScale * scale;
    const height = naturalHeight * coverScale * scale;
    const imageX = stripWidth / 2 + customStrip.stripTransform.x * transformScale - width / 2;
    const imageY = stripHeight / 2 + customStrip.stripTransform.y * transformScale - height / 2;

    ctx.drawImage(image, imageX, imageY, width, height);
};

const getFrameLayoutFromCustomSlot = (slot: CustomStripSlot): FrameLayout => ({
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    rotation: slot.rotation,
    shape: slot.shape,
});

const createPremadeSlotPath = (slot: PremadeSlot) => {
    const path = new Path2D();
    const radius = Math.min(slot.radius ?? 0, slot.width / 2, slot.height / 2);

    if (radius <= 0) {
        path.rect(slot.x, slot.y, slot.width, slot.height);
        return path;
    }

    return createRoundedRectPath(slot.x, slot.y, slot.width, slot.height, radius);
};

const drawPremadeSlotMedia = (
    ctx: CanvasRenderingContext2D,
    media: HTMLImageElement | HTMLVideoElement,
    slot: PremadeSlot,
    filterName: string,
    scratch: FilterScratchCanvas | null,
    mirrorHorizontal = false,
) => {
    const centerX = slot.x + slot.width / 2;
    const centerY = slot.y + slot.height / 2;
    const rotation = ((slot.rotation ?? 0) * Math.PI) / 180;

    ctx.save();
    if (rotation !== 0) {
        ctx.translate(centerX, centerY);
        ctx.rotate(rotation);
        ctx.translate(-centerX, -centerY);
    }

    ctx.clip(createPremadeSlotPath(slot));
    drawFilteredMediaCover(
        ctx,
        media,
        slot.x,
        slot.y,
        slot.width,
        slot.height,
        media instanceof HTMLVideoElement ? filterName : "None",
        scratch,
        mirrorHorizontal,
    );
    ctx.restore();
};

const drawMinimalVideoSlot = (
    ctx: CanvasRenderingContext2D,
    frameLayout: FrameLayout,
    video: HTMLVideoElement | null,
    fallbackImage: HTMLImageElement | null,
    borderColor: string,
    borderThickness: number,
    filterName: string,
    scratch: FilterScratchCanvas | null,
    mirrorHorizontal = false,
) => {
    const frameShape = getFrameShape(frameLayout.shape);
    const frameCenterX = frameLayout.x + frameLayout.width / 2;
    const frameCenterY = frameLayout.y + frameLayout.height / 2;
    const rotation = (frameLayout.rotation * Math.PI) / 180;
    const innerX = frameLayout.x + borderThickness;
    const innerY = frameLayout.y + borderThickness;
    const innerWidth = frameLayout.width - borderThickness * 2;
    const innerHeight = frameLayout.height - borderThickness * 2;
    const innerRadius = Math.max(0, FRAME_RADIUS - borderThickness);

    ctx.save();
    if (rotation !== 0) {
        ctx.translate(frameCenterX, frameCenterY);
        ctx.rotate(rotation);
        ctx.translate(-frameCenterX, -frameCenterY);
    }

    ctx.fillStyle = borderThickness > 0 ? borderColor : "#FFFFFF";
    ctx.fill(createFramePath(frameShape, frameLayout.x, frameLayout.y, frameLayout.width, frameLayout.height, FRAME_RADIUS));

    if (innerWidth > 0 && innerHeight > 0) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fill(createFramePath(frameShape, innerX, innerY, innerWidth, innerHeight, innerRadius));

        const media = video ?? fallbackImage;

        if (media) {
            ctx.save();
            ctx.clip(createFramePath(frameShape, innerX, innerY, innerWidth, innerHeight, innerRadius));
            if (video) {
                drawFilteredMediaCover(ctx, video, innerX, innerY, innerWidth, innerHeight, filterName, scratch, mirrorHorizontal);
            } else {
                drawMediaCover(ctx, media, innerX, innerY, innerWidth, innerHeight);
            }
            ctx.restore();
        }
    }

    if (borderThickness > 0) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderThickness;
        ctx.stroke(createFramePath(
            frameShape,
            frameLayout.x + borderThickness / 2,
            frameLayout.y + borderThickness / 2,
            frameLayout.width - borderThickness,
            frameLayout.height - borderThickness,
            Math.max(0, FRAME_RADIUS - borderThickness / 2),
        ));
    }

    ctx.restore();
};

const getVideoDurationSeconds = (video: HTMLVideoElement, fallbackDurationMs: number) => {
    if (Number.isFinite(video.duration) && video.duration > 0) {
        return video.duration;
    }

    return Math.max(0.001, fallbackDurationMs / 1000);
};

const getClipStartSeconds = (
    video: HTMLVideoElement,
    clip: CapturedVideoClip | undefined,
) => {
    const durationSeconds = getVideoDurationSeconds(video, clip?.durationMs ?? 0);
    const startSeconds = Math.max(0, (clip?.startOffsetMs ?? 0) / 1000);

    return Math.min(startSeconds, Math.max(0, durationSeconds - 0.05));
};

const seekVideo = (video: HTMLVideoElement, currentTimeSeconds: number) =>
    new Promise<void>((resolve) => {
        if (
            Math.abs(video.currentTime - currentTimeSeconds) < 0.02
            && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        ) {
            resolve();
            return;
        }

        let timeoutId = 0;
        const cleanup = () => {
            video.removeEventListener("seeked", handleSeeked);
            window.clearTimeout(timeoutId);
            resolve();
        };
        const handleSeeked = () => cleanup();

        video.addEventListener("seeked", handleSeeked, { once: true });
        timeoutId = window.setTimeout(cleanup, 500);
        video.currentTime = currentTimeSeconds;
    });

const prepareVideosAtStart = async (
    videos: HTMLVideoElement[],
    outputDurationMs: number,
    videoClips: CapturedVideoClip[],
) => {
    const outputDurationSeconds = Math.max(0.001, outputDurationMs / 1000);

    await Promise.all(videos.map(async (video, index) => {
        const clip = videoClips[index];
        const sourceDurationSeconds = getVideoDurationSeconds(
            video,
            clip?.durationMs ?? outputDurationMs,
        );
        const startSeconds = getClipStartSeconds(video, clip);
        const playableDurationSeconds = Math.max(0.001, sourceDurationSeconds - startSeconds);

        video.pause();
        video.loop = playableDurationSeconds + 0.08 < outputDurationSeconds;
        await seekVideo(video, startSeconds);

        try {
            video.playbackRate = 1;
        } catch {
        }

    }));
};

const startVideos = async (videos: HTMLVideoElement[]) => {
    await Promise.all(videos.map((video) => video.play().catch(() => undefined)));
};

const getVideoFrameTimeSeconds = (
    video: HTMLVideoElement,
    clip: CapturedVideoClip | undefined,
    outputElapsedMs: number,
    outputDurationMs: number,
) => {
    const sourceDurationSeconds = getVideoDurationSeconds(
        video,
        clip?.durationMs ?? outputDurationMs,
    );
    const startSeconds = getClipStartSeconds(video, clip);
    const playableDurationSeconds = Math.max(0.001, sourceDurationSeconds - startSeconds);
    const outputElapsedSeconds = Math.max(0, outputElapsedMs / 1000);
    const shouldLoop = playableDurationSeconds + 0.08 < outputDurationMs / 1000;

    if (shouldLoop) {
        return startSeconds + outputElapsedSeconds % playableDurationSeconds;
    }

    return Math.min(
        startSeconds + outputElapsedSeconds,
        Math.max(startSeconds, sourceDurationSeconds - 0.05),
    );
};

const createVideoFrameSeeker = (
    videos: HTMLVideoElement[],
    outputDurationMs: number,
    videoClips: CapturedVideoClip[],
) => async (outputElapsedMs: number) => {
    await Promise.all(videos.map(async (video, index) => {
        video.pause();
        video.loop = false;
        await seekVideo(
            video,
            getVideoFrameTimeSeconds(
                video,
                videoClips[index],
                outputElapsedMs,
                outputDurationMs,
            ),
        );
    }));
};

const pauseVideos = (videos: HTMLVideoElement[]) => {
    videos.forEach((video) => {
        video.pause();
        video.loop = false;
        video.playbackRate = 1;
    });
};

const waitForAnimationFrame = () =>
    new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
    });

const waitForRealtimeAnimationFrame = (timeoutMs: number) =>
    new Promise<void>((resolve, reject) => {
        if (typeof document !== "undefined" && document.hidden) {
            reject(new Error("Tab became hidden during real-time video export."));
            return;
        }

        let settled = false;
        let frameId = 0;
        let timeoutId = 0;

        const cleanup = () => {
            window.cancelAnimationFrame(frameId);
            window.clearTimeout(timeoutId);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", handleVisibilityChange);
            }
        };

        const handleVisibilityChange = () => {
            if (!settled && document.hidden) {
                settled = true;
                cleanup();
                reject(new Error("Tab became hidden during real-time video export."));
            }
        };

        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", handleVisibilityChange);
        }

        timeoutId = window.setTimeout(() => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new Error("Animation frame stalled during real-time video export."));
        }, timeoutMs);

        frameId = window.requestAnimationFrame(() => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve();
        });
    });

const getOutputVideoEncoderConfig = ({
    width,
    height,
    durationMs,
    fps,
    targetOutputBytes,
    latencyMode = "quality",
}: {
    width: number;
    height: number;
    durationMs: number;
    fps: number;
    targetOutputBytes?: number;
    latencyMode?: VideoEncoderConfig["latencyMode"];
}) => ({
    codec: OUTPUT_MP4_CODEC,
    width,
    height,
    bitrate: getTargetOutputBitrate(durationMs, targetOutputBytes),
    framerate: fps,
    latencyMode,
});

const canUseWebCodecsMp4 = async (config: VideoEncoderConfig) => {
    if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
        return false;
    }

    try {
        const support = await VideoEncoder.isConfigSupported(config);

        return support.supported === true;
    } catch {
        return false;
    }
};

const recordCanvasWithRealtimeWebCodecs = async ({
    canvas,
    durationMs,
    fps,
    targetOutputBytes,
    prepareInitialFrame,
    startRealtimePlayback,
    drawFrame,
}: {
    canvas: HTMLCanvasElement;
    durationMs: number;
    fps: number;
    targetOutputBytes?: number;
    prepareInitialFrame?: () => Promise<void>;
    startRealtimePlayback?: () => Promise<void>;
    drawFrame: () => void;
}) => {
    if (typeof document !== "undefined" && document.hidden) {
        throw new Error("Skipping real-time video export while tab is hidden.");
    }

    const encoderConfig = getOutputVideoEncoderConfig({
        width: canvas.width,
        height: canvas.height,
        durationMs,
        fps,
        targetOutputBytes,
        latencyMode: "realtime",
    });

    if (!await canUseWebCodecsMp4(encoderConfig)) {
        throw new Error("Real-time WebCodecs MP4 export is not supported in this browser.");
    }

    const frameIntervalMs = 1000 / fps;
    const durationUs = Math.round(durationMs * 1000);
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
        target,
        video: {
            codec: "avc",
            width: canvas.width,
            height: canvas.height,
            frameRate: fps,
        },
        fastStart: "in-memory",
    });

    await new Promise<void>((resolve, reject) => {
        const encoder = new VideoEncoder({
            output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
            error: reject,
        });

        const encodeFrames = async () => {
            encoder.configure(encoderConfig);
            await prepareInitialFrame?.();

            let lastTimestampUs = 0;
            let sampleIndex = 0;

            const encodeCanvasFrame = (timestampUs: number, index: number) => {
                const frame = new VideoFrame(canvas, {
                    timestamp: timestampUs,
                    // The next sample replaces this duration in the MP4 timing table.
                    // For the final sample it closes the track at the exact timer boundary.
                    duration: Math.max(1, durationUs - timestampUs),
                });

                try {
                    encoder.encode(frame, {
                        keyFrame: index === 0 || index % Math.max(1, fps * 2) === 0,
                    });
                } finally {
                    frame.close();
                }
            };

            drawFrame();
            encodeCanvasFrame(0, sampleIndex);
            await startRealtimePlayback?.();

            const startedAt = performance.now();
            const maxFrameGapUs = MAX_REALTIME_FRAME_GAP_MS * 1000;
            const minExpectedFrames = Math.max(
                2,
                Math.floor((durationMs / 1000) * fps * MIN_REALTIME_CAPTURE_RATIO),
            );
            let nextTargetElapsedMs = frameIntervalMs;

            while (true) {
                const waitUntilMs = Math.min(nextTargetElapsedMs, durationMs);

                while (performance.now() - startedAt < waitUntilMs) {
                    await waitForRealtimeAnimationFrame(MAX_REALTIME_FRAME_GAP_MS);
                }

                const elapsedBeforeDrawMs = performance.now() - startedAt;

                if (elapsedBeforeDrawMs >= durationMs) break;

                drawFrame();

                const capturedTimestampUs = Math.max(
                    lastTimestampUs + 1,
                    Math.min(durationUs - 1, Math.round((performance.now() - startedAt) * 1000)),
                );

                if (capturedTimestampUs - lastTimestampUs > maxFrameGapUs) {
                    throw new Error("Real-time video export dropped too many frames.");
                }

                sampleIndex += 1;
                encodeCanvasFrame(capturedTimestampUs, sampleIndex);
                lastTimestampUs = capturedTimestampUs;

                const elapsedAfterCaptureMs = performance.now() - startedAt;
                const nextFrameIndex = Math.floor(elapsedAfterCaptureMs / frameIntervalMs) + 1;

                nextTargetElapsedMs = nextFrameIndex * frameIntervalMs;
            }

            if (sampleIndex + 1 < minExpectedFrames) {
                throw new Error("Real-time video export captured too few frames.");
            }

            await encoder.flush();
            encoder.close();
            muxer.finalize();
            resolve();
        };

        void encodeFrames().catch((error) => {
            if (encoder.state !== "closed") {
                encoder.close();
            }
            reject(error);
        });
    });

    return new Blob([target.buffer], { type: "video/mp4" });
};

const recordCanvasWithWebCodecs = async ({
    canvas,
    durationMs,
    fps,
    targetOutputBytes,
    prepareFrame,
    drawFrame,
}: {
    canvas: HTMLCanvasElement;
    durationMs: number;
    fps: number;
    targetOutputBytes?: number;
    prepareFrame?: (elapsedMs: number) => Promise<void>;
    drawFrame: () => void;
}) => {
    const encoderConfig = getOutputVideoEncoderConfig({
        width: canvas.width,
        height: canvas.height,
        durationMs,
        fps,
        targetOutputBytes,
    });

    if (!await canUseWebCodecsMp4(encoderConfig)) {
        throw new Error("WebCodecs MP4 export is not supported in this browser.");
    }

    const frameCount = Math.max(1, Math.round((durationMs / 1000) * fps));
    const frameDurationUs = Math.round(1_000_000 / fps);
    const durationUs = Math.round(durationMs * 1000);
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
        target,
        video: {
            codec: "avc",
            width: canvas.width,
            height: canvas.height,
            frameRate: fps,
        },
        fastStart: "in-memory",
    });

    await new Promise<void>((resolve, reject) => {
        const encoder = new VideoEncoder({
            output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
            error: reject,
        });

        const encodeFrames = async () => {
            encoder.configure(encoderConfig);

            for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
                const targetElapsedMs = Math.min((frameIndex / fps) * 1000, durationMs);

                await prepareFrame?.(targetElapsedMs);
                drawFrame();

                const timestamp = Math.min(frameIndex * frameDurationUs, Math.max(0, durationUs - 1));
                const nextTimestamp = frameIndex === frameCount - 1
                    ? durationUs
                    : Math.min((frameIndex + 1) * frameDurationUs, durationUs);
                const frame = new VideoFrame(canvas, {
                    timestamp,
                    duration: Math.max(1, nextTimestamp - timestamp),
                });

                encoder.encode(frame, {
                    keyFrame: frameIndex === 0 || frameIndex % Math.max(1, fps * 2) === 0,
                });
                frame.close();

                if (!prepareFrame && frameIndex % Math.max(1, Math.floor(fps / 2)) === 0) {
                    await waitForAnimationFrame();
                }
            }

            await encoder.flush();
            encoder.close();
            muxer.finalize();
            resolve();
        };

        void encodeFrames().catch((error) => {
            if (encoder.state !== "closed") {
                encoder.close();
            }
            reject(error);
        });
    });

    return new Blob([target.buffer], { type: "video/mp4" });
};

const recordCanvasWithMediaRecorder = async ({
    canvas,
    durationMs,
    fps,
    targetOutputBytes,
    startRealtimePlayback,
    drawFrame,
}: {
    canvas: HTMLCanvasElement;
    durationMs: number;
    fps: number;
    targetOutputBytes?: number;
    startRealtimePlayback?: () => Promise<void>;
    drawFrame: () => void;
}) => {
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
        throw new Error("Video export is not supported in this browser.");
    }

    const stream = canvas.captureStream(fps);

    const recorderMimeType = getOutputRecorderMimeType();

    if (!recorderMimeType) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("Video export is not supported in this browser.");
    }

    const recorder = new MediaRecorder(stream, {
        mimeType: recorderMimeType,
        videoBitsPerSecond: getTargetOutputBitrate(durationMs, targetOutputBytes),
    });
    const chunks: Blob[] = [];

    recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            chunks.push(event.data);
        }
    };

    drawFrame();
    recorder.start(1000);
    const startedAt = performance.now();

    void startRealtimePlayback?.();

    return new Promise<Blob>((resolve, reject) => {
        let frameId = 0;

        recorder.onerror = () => {
            stream.getTracks().forEach((track) => track.stop());
            reject(new Error("Could not record strip video."));
        };

        recorder.onstop = () => {
            const outputMimeType = getContainerMimeType(recorder.mimeType || recorderMimeType);

            window.cancelAnimationFrame(frameId);
            stream.getTracks().forEach((track) => track.stop());

            if (outputMimeType !== "video/mp4") {
                reject(new Error("Could not export video."));
                return;
            }

            resolve(new Blob(chunks, { type: outputMimeType }));
        };

        const tick = () => {
            const elapsedMs = performance.now() - startedAt;

            drawFrame();

            if (elapsedMs >= durationMs) {
                if (recorder.state !== "inactive") {
                    recorder.stop();
                }
                return;
            }

            frameId = window.requestAnimationFrame(tick);
        };

        frameId = window.requestAnimationFrame(tick);
    });
};

const recordCanvas = async ({
    canvas,
    durationMs,
    fps,
    targetOutputBytes,
    prepareFrame,
    prepareInitialFrame,
    startRealtimePlayback,
    drawFrame,
}: {
    canvas: HTMLCanvasElement;
    durationMs: number;
    fps: number;
    targetOutputBytes?: number;
    prepareFrame?: (elapsedMs: number) => Promise<void>;
    prepareInitialFrame?: () => Promise<void>;
    startRealtimePlayback?: () => Promise<void>;
    drawFrame: () => void;
}) => {
    const recordRealtime = async () => {
        await prepareInitialFrame?.();

        return recordCanvasWithMediaRecorder({
            canvas,
            durationMs,
            fps,
            targetOutputBytes,
            startRealtimePlayback,
            drawFrame,
        });
    };
    try {
        return await recordCanvasWithRealtimeWebCodecs({
            canvas,
            durationMs,
            fps,
            targetOutputBytes,
            prepareInitialFrame,
            startRealtimePlayback,
            drawFrame,
        });
    } catch (error) {
        console.warn(error);
    }

    try {
        return await recordCanvasWithWebCodecs({
            canvas,
            durationMs,
            fps,
            targetOutputBytes,
            prepareFrame,
            drawFrame,
        });
    } catch (error) {
        console.warn(error);
    }

    return recordRealtime();
};

export async function renderStripVideo({
    finalStripConfig,
    selectedMode,
    selectedFilter,
    premadeStrip,
    photos,
    videoClips,
    targetDurationMs,
    fps = DEFAULT_OUTPUT_FPS,
}: RenderStripVideoInput) {
    if (videoClips.length === 0) {
        throw new Error("No captured video clips are available.");
    }

    const [videos, fallbackImages] = await Promise.all([
        Promise.all(videoClips.map((clip) => loadVideo(clip.src))),
        Promise.all(
            photos.map(async (photo) => {
                try {
                    return await loadImage(photo);
                } catch {
                    return null;
                }
            }),
        ),
    ]);
    const durationMs = Math.max(
        1000,
        targetDurationMs ?? Math.max(...videoClips.map((clip) => clip.durationMs)),
    );
    const canvas = document.createElement("canvas");
    let renderWidth = 0;
    let renderHeight = 0;

    if (premadeStrip) {
        renderWidth = premadeStrip.width;
        renderHeight = premadeStrip.height;
    } else {
        const stripSpec = STRIP_SPECS[selectedMode] ?? DEFAULT_STRIP_SPEC;

        renderWidth = stripSpec.width;
        renderHeight = stripSpec.height;
    }

    const outputCanvasSize = getVideoOutputCanvasSize(renderWidth, renderHeight);

    canvas.width = outputCanvasSize.width;
    canvas.height = outputCanvasSize.height;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
        throw new Error("Could not create video canvas context.");
    }

    const filterScratchCanvas = document.createElement("canvas");
    const filterScratchContext = filterScratchCanvas.getContext("2d");
    const filterScratch = filterScratchContext
        ? {
            canvas: filterScratchCanvas,
            ctx: filterScratchContext,
        }
        : null;
    const overlayImage = premadeStrip ? await loadImage(premadeStrip.exportSrc) : null;
    const stripSpec = STRIP_SPECS[selectedMode] ?? DEFAULT_STRIP_SPEC;
    const resolvedFilter = selectedFilter ?? finalStripConfig.selectedFilter;
    const customStripImage = !premadeStrip && finalStripConfig.customStrip?.stripPhotoUrl
        ? await loadImage(finalStripConfig.customStrip.stripPhotoUrl).catch(() => null)
        : null;

    const drawFrame = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(
            canvas.width / renderWidth,
            0,
            0,
            canvas.height / renderHeight,
            0,
            0,
        );

        if (premadeStrip && overlayImage) {
            premadeStrip.slots.forEach((slot, index) => {
                const video = videos[index];
                const media = video ?? fallbackImages[index];
                if (!media) return;

                drawPremadeSlotMedia(
                    ctx,
                    media,
                    slot,
                    resolvedFilter,
                    filterScratch,
                    Boolean(video && videoClips[index]?.mirrorHorizontal),
                );
            });
            ctx.drawImage(overlayImage, 0, 0, premadeStrip.width, premadeStrip.height);
            return;
        }

        if (finalStripConfig.customStrip && customStripImage) {
            drawCustomStripBackground(
                ctx,
                customStripImage,
                finalStripConfig.customStrip,
                stripSpec.width,
                stripSpec.height,
            );
        } else {
            ctx.fillStyle = finalStripConfig.backgroundColor;
            ctx.fillRect(0, 0, stripSpec.width, stripSpec.height);
        }

        const slotCount = Math.max(
            finalStripConfig.customStrip?.slots.length ?? 0,
            photos.length,
            videos.length,
        );
        const frameHeight = stripSpec.frameWidth / stripSpec.frameAspectRatio;
        const frameX = (stripSpec.width - stripSpec.frameWidth) / 2;
        const borderThickness = Math.min(
            MAX_BORDER_THICKNESS,
            Math.max(MIN_BORDER_THICKNESS, finalStripConfig.borderThickness),
        ) * (stripSpec.width / stripSpec.previewWidth);

        for (let index = 0; index < slotCount; index += 1) {
            const customSlot = finalStripConfig.customStrip?.slots[index];
            const frameWidthScale = 1 + (BASE_FRAME_WIDTH_VALUE - BASE_FRAME_WIDTH_VALUE) * FRAME_WIDTH_SCALE_STEP;
            const resolvedFrameWidth = stripSpec.frameWidth * frameWidthScale;
            const resolvedFrameHeight = resolvedFrameWidth / stripSpec.frameAspectRatio;
            const frameY = FRAME_TOP_GAP + index * (frameHeight + FRAME_GAP);
            const defaultFrameX = frameX + (stripSpec.frameWidth - resolvedFrameWidth) / 2;
            const defaultFrameY = frameY + (frameHeight - resolvedFrameHeight) / 2;
            const frameLayout = customSlot
                ? getFrameLayoutFromCustomSlot(customSlot)
                : {
                    x: defaultFrameX,
                    y: defaultFrameY,
                    width: resolvedFrameWidth,
                    height: resolvedFrameHeight,
                    rotation: 0,
                    shape: finalStripConfig.slotShapes[index] ?? "Basic",
                };
            const video = videos[index] ?? null;

            drawMinimalVideoSlot(
                ctx,
                frameLayout,
                video,
                fallbackImages[index] ?? null,
                finalStripConfig.borderColor,
                borderThickness,
                resolvedFilter,
                filterScratch,
                Boolean(video && videoClips[index]?.mirrorHorizontal),
            );
        }

        if (borderThickness > 0) {
            const stripStrokeInset = borderThickness / 2;

            ctx.strokeStyle = finalStripConfig.borderColor;
            ctx.lineWidth = borderThickness;
            ctx.strokeRect(
                stripStrokeInset,
                stripStrokeInset,
                stripSpec.width - borderThickness,
                stripSpec.height - borderThickness,
            );
        }
    };

    const targetOutputByteAttempts = [
        TARGET_OUTPUT_VIDEO_BYTES,
        2.7 * 1024 * 1024,
        2.2 * 1024 * 1024,
    ];
    for (const targetOutputBytes of targetOutputByteAttempts) {
        try {
            pauseVideos(videos);

            const prepareFrame = createVideoFrameSeeker(videos, durationMs, videoClips);

            const blob = await recordCanvas({
                canvas,
                durationMs,
                fps,
                targetOutputBytes,
                prepareFrame,
                prepareInitialFrame: () => prepareVideosAtStart(videos, durationMs, videoClips),
                startRealtimePlayback: () => startVideos(videos),
                drawFrame,
            });

            if (blob.size === 0) {
                throw new Error("Could not export strip video.");
            }

            if (blob.size > MAX_OUTPUT_VIDEO_BYTES) {
                continue;
            }

            const mimeType = blob.type || "video/mp4";

            return {
                url: createObjectUrl(blob),
                blob,
                mimeType,
                filename: getOutputFilename(),
                sizeBytes: blob.size,
            };
        } finally {
            pauseVideos(videos);
        }
    }

    throw new Error("Could not keep the video under 5 MB. Try a shorter timer or fewer shots.");
}
