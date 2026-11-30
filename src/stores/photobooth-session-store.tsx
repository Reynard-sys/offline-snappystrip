import { create } from "zustand";
import { revokeObjectUrl } from "@/lib/object-url";
import type { StripMode } from "@/data/premade-strips";

type PhotoSource = "photobooth" | "upload" | null;
type StripEditorMode = "minimalist" | "premade" | "uploaded" | "custom" | "collab";
type BackendAssetKind = "image" | "video";

export type PhotoTransform = {
    x: number;
    y: number;
    scale: number;
};

export type UploadedPhotoSlot = {
    id: string;
    src: string;
    naturalWidth: number;
    naturalHeight: number;
    frameWidth: number;
    frameHeight: number;
    transform: PhotoTransform;
};

export type CapturedVideoClip = {
    src: string;
    durationMs: number;
    mimeType: string;
    startOffsetMs?: number;
    mirrorHorizontal?: boolean;
};

export type CustomStripSlot = {
    x: number;
    y: number;
    width: number;
    height: number;
    aspectRatio: number;
    rotation: number;
    shape: string;
};

export type CustomStripConfig = {
    stripPhotoUrl: string | null;
    stripAssetId?: string | null;
    stripTransform: PhotoTransform;
    stripNaturalWidth: number;
    stripNaturalHeight: number;
    stripSourcePreviewWidth: number;
    slots: CustomStripSlot[];
};

export type PremadeStripConfig = {
    stripId: string;
    mode: StripMode;
};

export type CollabStripConfig = PremadeStripConfig & {
    collabId: string;
};

export type FinalStripConfig = {
    editorMode: StripEditorMode;
    backgroundColor: string;
    borderColor: string;
    borderThickness: number;
    slotShapes: Record<number, string>;
    selectedFilter: string;
    customStrip: CustomStripConfig | null;
    premadeStrip: PremadeStripConfig | null;
    collabStrip?: CollabStripConfig | null;
};

const defaultFinalStripConfig: FinalStripConfig = {
    editorMode: "minimalist",
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
    borderThickness: 0,
    slotShapes: {},
    selectedFilter: "None",
    customStrip: null,
    premadeStrip: null,
    collabStrip: null,
};

type CreateDesignState = {
    photoUrl: string | null;
    transform: PhotoTransform;
};

type BackendAssetState = {
    assetId: string | null;
    signature: string | null;
    sessionToken: string | null;
};

export type QrDownloadState = {
    qrImageUrl: string;
    qrImageVersion?: string;
    downloadUrl: string;
    expiresAt: string | null;
    assetId: string;
    imageAssetId?: string;
    signature: string;
    mediaType: BackendAssetKind;
};

export type CachedRenderedVideo = {
    signature: string;
    url: string;
    blob: Blob;
    mimeType: string;
    filename: string;
    sizeBytes: number;
};

const createDownloadSessionId = () => {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }

    return `download-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

const createEmptyBackendAsset = (): BackendAssetState => ({
    assetId: null,
    signature: null,
    sessionToken: null,
});

const createEmptyUploadSlots = (numberOfShots: number) =>
    Array.from<UploadedPhotoSlot | null>({ length: Math.max(0, numberOfShots) }).fill(null);

const resizeUploadedPhotoSlots = (
    slots: Array<UploadedPhotoSlot | null>,
    numberOfShots: number,
) => {
    const nextSlotCount = Math.max(0, numberOfShots);
    const removedSlots = slots.slice(nextSlotCount);

    removedSlots.forEach((slot) => {
        if (slot) revokeObjectUrl(slot.src);
    });

    return Array.from({ length: nextSlotCount }, (_, index) => slots[index] ?? null);
};

const getUploadedPhotoSources = (slots: Array<UploadedPhotoSlot | null>) =>
    slots.map((slot) => slot?.src ?? "");

const revokeVideoClips = (clips: CapturedVideoClip[]) => {
    clips.forEach((clip) => revokeObjectUrl(clip.src));
};

const revokeRenderedVideo = (renderedVideo: CachedRenderedVideo | null) => {
    if (renderedVideo) {
        revokeObjectUrl(renderedVideo.url);
    }
};

type PhotoboothSessionStore = {
    timer: number;
    numberOfShots: number;
    selectedMode: string;
    videoEnabled: boolean;
    originalPhotos: string[];
    filteredPhotos: string[];
    capturedPhotos: string[];
    capturedVideoClips: CapturedVideoClip[];
    uploadedPhotoSlots: Array<UploadedPhotoSlot | null>;
    selectedFilter: string;
    finalStripConfig: FinalStripConfig;
    photoSource: PhotoSource;
    createDesign: CreateDesignState;
    downloadSessionId: string;
    backendImageAsset: BackendAssetState;
    backendVideoAsset: BackendAssetState;
    renderedVideo: CachedRenderedVideo | null;
    qrDownload: QrDownloadState | null;
    skipDownloadIntro: boolean;
    activeCollabId: string | null;
    collabStartedAt: number | null;

    setNumberOfShots: (numberOfShots: number) => void;
    setSelectedMode: (selectedMode: string) => void;
    setPhotoSource: (photoSource: PhotoSource) => void;
    setCreateDesignPhotoUrl: (photoUrl: string | null) => void;
    setCreateDesignTransform: (transform: PhotoTransform) => void;
    clearCreateDesign: () => void;

    retakePhotoIndex: number | null;

    setSessionSettings: (settings: {
        timer: number;
        numberOfShots: number;
        selectedMode: string;
        videoEnabled: boolean;
    }) => void;

    setCapturedPhotos: (photos: string[]) => void;
    setCapturedVideoClips: (clips: CapturedVideoClip[]) => void;
    setFilteredPhotos: (photos: string[]) => void;
    setSelectedFilter: (selectedFilter: string) => void;
    setFinalStripConfig: (config: FinalStripConfig) => void;
    setBackendAsset: (
        kind: BackendAssetKind,
        assetId: string,
        signature: string,
        sessionToken: string,
    ) => void;
    clearBackendAsset: (kind: BackendAssetKind) => void;
    setRenderedVideo: (renderedVideo: CachedRenderedVideo | null) => void;
    clearRenderedVideo: () => void;
    resetBackendDownloadState: () => void;
    setQrDownload: (qrDownload: QrDownloadState) => void;
    clearQrDownload: () => void;
    setSkipDownloadIntro: (skipDownloadIntro: boolean) => void;
    startCollabFlow: (collabId: string, startedAt?: number) => void;
    clearCollabFlow: () => void;
    setUploadedPhotoSlot: (index: number, photo: UploadedPhotoSlot) => void;
    updateUploadedPhotoDimensions: (
        index: number,
        photoId: string,
        dimensions: { naturalWidth: number; naturalHeight: number }
    ) => void;
    updateUploadedPhotoTransform: (index: number, transform: Partial<PhotoTransform>) => void;
    updateUploadedPhotoFrameSize: (
        index: number,
        frameSize: { frameWidth: number; frameHeight: number }
    ) => void;
    clearUploadedPhotoSlots: () => void;
    replaceCapturedPhoto: (index: number, photo: string) => void;
    replaceCapturedVideoClip: (index: number, clip: CapturedVideoClip) => void;
    clearCapturedVideoClips: () => void;
    clearCapturedPhotos: () => void;

    setRetakePhotoIndex: (index: number | null) => void;
};

export const usePhotoboothSessionStore = create<PhotoboothSessionStore>((set) => ({
    timer: 3,
    numberOfShots: 3,
    selectedMode: "IG story",
    videoEnabled: false,
    originalPhotos: [],
    filteredPhotos: [],
    capturedPhotos: [],
    capturedVideoClips: [],
    uploadedPhotoSlots: createEmptyUploadSlots(3),
    selectedFilter: "None",
    finalStripConfig: defaultFinalStripConfig,
    photoSource: null,
    createDesign: {
        photoUrl: null,
        transform: {
            x: 0,
            y: 0,
            scale: 1,
        },
    },
    downloadSessionId: createDownloadSessionId(),
    backendImageAsset: createEmptyBackendAsset(),
    backendVideoAsset: createEmptyBackendAsset(),
    renderedVideo: null,
    qrDownload: null,
    skipDownloadIntro: false,
    activeCollabId: null,
    collabStartedAt: null,

    retakePhotoIndex: null,

    setNumberOfShots: (numberOfShots) =>
        set((state) => {
            const uploadedPhotoSlots = resizeUploadedPhotoSlots(state.uploadedPhotoSlots, numberOfShots);

            if (state.photoSource !== "upload") {
                return { numberOfShots, uploadedPhotoSlots };
            }

            const uploadedPhotoSources = getUploadedPhotoSources(uploadedPhotoSlots);

            return {
                numberOfShots,
                uploadedPhotoSlots,
                originalPhotos: uploadedPhotoSources,
                filteredPhotos: uploadedPhotoSources,
                capturedPhotos: uploadedPhotoSources,
                selectedFilter: "None",
            };
        }),
    setSelectedMode: (selectedMode) => set({ selectedMode }),
    setPhotoSource: (photoSource) => set({ photoSource }),

    setCreateDesignPhotoUrl: (photoUrl) =>
        set((state) => {
            if (
                state.createDesign.photoUrl &&
                state.createDesign.photoUrl.startsWith("blob:") &&
                state.createDesign.photoUrl !== photoUrl
            ) {
                revokeObjectUrl(state.createDesign.photoUrl);
            }

            return {
                createDesign: {
                    photoUrl,
                    transform: {
                        x: 0,
                        y: 0,
                        scale: 1,
                    },
                },
            };
        }),

    setCreateDesignTransform: (transform) =>
        set((state) => ({
            createDesign: {
                ...state.createDesign,
                transform,
            },
        })),

    clearCreateDesign: () =>
        set((state) => {
            if (state.createDesign.photoUrl) {
                revokeObjectUrl(state.createDesign.photoUrl);
            }

            return {
                createDesign: {
                    photoUrl: null,
                    transform: {
                        x: 0,
                        y: 0,
                        scale: 1,
                    },
                },
            };
        }),

    setSessionSettings: (settings) =>
        set((state) => {
            const uploadedPhotoSlots = resizeUploadedPhotoSlots(
                state.uploadedPhotoSlots,
                settings.numberOfShots,
            );

            if (state.photoSource !== "upload") {
                return { ...settings, uploadedPhotoSlots };
            }

            const uploadedPhotoSources = getUploadedPhotoSources(uploadedPhotoSlots);

            return {
                ...settings,
                uploadedPhotoSlots,
                originalPhotos: uploadedPhotoSources,
                filteredPhotos: uploadedPhotoSources,
                capturedPhotos: uploadedPhotoSources,
                selectedFilter: "None",
            };
        }),

    setCapturedPhotos: (photos) =>
        set((state) => {
            state.originalPhotos.forEach((photoUrl) => {
                if (!photos.includes(photoUrl)) {
                    revokeObjectUrl(photoUrl);
                }
            });

            revokeRenderedVideo(state.renderedVideo);

            return {
                originalPhotos: photos,
                filteredPhotos: photos,
                capturedPhotos: photos,
                downloadSessionId: createDownloadSessionId(),
                backendImageAsset: createEmptyBackendAsset(),
                backendVideoAsset: createEmptyBackendAsset(),
                renderedVideo: null,
                qrDownload: null,
                skipDownloadIntro: false,
                uploadedPhotoSlots:
                    state.photoSource === "upload"
                        ? resizeUploadedPhotoSlots([], state.numberOfShots)
                        : state.uploadedPhotoSlots,
                selectedFilter: "None",
            };
        }),

    setCapturedVideoClips: (clips) =>
        set((state) => {
            const nextClipUrls = new Set(clips.map((clip) => clip.src));
            state.capturedVideoClips.forEach((clip) => {
                if (!nextClipUrls.has(clip.src)) {
                    revokeObjectUrl(clip.src);
                }
            });

            revokeRenderedVideo(state.renderedVideo);

            return {
                capturedVideoClips: clips,
                renderedVideo: null,
            };
        }),

    setFilteredPhotos: (photos) =>
        set((state) => {
            state.filteredPhotos.forEach((photoUrl) => {
                if (!state.originalPhotos.includes(photoUrl) && !photos.includes(photoUrl)) {
                    revokeObjectUrl(photoUrl);
                }
            });

            revokeRenderedVideo(state.renderedVideo);

            return {
                filteredPhotos: photos,
                capturedPhotos: photos,
                renderedVideo: null,
                qrDownload: null,
            };
        }),

    setSelectedFilter: (selectedFilter) => set({ selectedFilter }),
    setFinalStripConfig: (finalStripConfig) =>
        set((state) => {
            revokeRenderedVideo(state.renderedVideo);

            return { finalStripConfig, renderedVideo: null, qrDownload: null };
        }),
    setBackendAsset: (kind, assetId, signature, sessionToken) =>
        set(() => (
            kind === "video"
                ? { backendVideoAsset: { assetId, signature, sessionToken } }
                : { backendImageAsset: { assetId, signature, sessionToken } }
        )),
    clearBackendAsset: (kind) =>
        set(() => (
            kind === "video"
                ? { backendVideoAsset: createEmptyBackendAsset() }
                : { backendImageAsset: createEmptyBackendAsset() }
        )),
    setRenderedVideo: (renderedVideo) =>
        set((state) => {
            if (state.renderedVideo && state.renderedVideo.url !== renderedVideo?.url) {
                revokeObjectUrl(state.renderedVideo.url);
            }

            return { renderedVideo };
        }),
    clearRenderedVideo: () =>
        set((state) => {
            revokeRenderedVideo(state.renderedVideo);

            return { renderedVideo: null };
        }),
    resetBackendDownloadState: () =>
        set((state) => {
            revokeRenderedVideo(state.renderedVideo);

            return {
                downloadSessionId: createDownloadSessionId(),
                backendImageAsset: createEmptyBackendAsset(),
                backendVideoAsset: createEmptyBackendAsset(),
                renderedVideo: null,
                qrDownload: null,
                skipDownloadIntro: false,
            };
        }),
    setQrDownload: (qrDownload) => set({ qrDownload }),
    clearQrDownload: () => set({ qrDownload: null }),
    setSkipDownloadIntro: (skipDownloadIntro) => set({ skipDownloadIntro }),
    startCollabFlow: (activeCollabId, collabStartedAt = Date.now()) =>
        set({ activeCollabId, collabStartedAt }),
    clearCollabFlow: () =>
        set({
            activeCollabId: null,
            collabStartedAt: null,
        }),

    setUploadedPhotoSlot: (index, photo) =>
        set((state) => {
            if (index < 0 || index >= state.numberOfShots) return {};

            const nextSlots = resizeUploadedPhotoSlots(state.uploadedPhotoSlots, state.numberOfShots);
            const currentSlot = nextSlots[index];
            const currentFilteredPhoto = state.filteredPhotos[index];

            if (currentSlot && currentSlot.src !== photo.src) {
                revokeObjectUrl(currentSlot.src);
            }

            if (
                currentFilteredPhoto &&
                currentFilteredPhoto !== currentSlot?.src &&
                currentFilteredPhoto !== photo.src
            ) {
                revokeObjectUrl(currentFilteredPhoto);
            }

            nextSlots[index] = photo;
            const uploadedPhotoSources = getUploadedPhotoSources(nextSlots);
            revokeVideoClips(state.capturedVideoClips);
            revokeRenderedVideo(state.renderedVideo);

            return {
                uploadedPhotoSlots: nextSlots,
                originalPhotos: uploadedPhotoSources,
                filteredPhotos: uploadedPhotoSources,
                capturedPhotos: uploadedPhotoSources,
                capturedVideoClips: [],
                selectedFilter: "None",
                downloadSessionId: createDownloadSessionId(),
                backendImageAsset: createEmptyBackendAsset(),
                backendVideoAsset: createEmptyBackendAsset(),
                renderedVideo: null,
                qrDownload: null,
                skipDownloadIntro: false,
                photoSource: "upload" as const,
            };
        }),

    updateUploadedPhotoDimensions: (index, photoId, dimensions) =>
        set((state) => {
            const currentSlot = state.uploadedPhotoSlots[index];

            if (!currentSlot || currentSlot.id !== photoId) return {};
            if (
                currentSlot.naturalWidth === dimensions.naturalWidth &&
                currentSlot.naturalHeight === dimensions.naturalHeight
            ) {
                return {};
            }

            const nextSlots = [...state.uploadedPhotoSlots];

            nextSlots[index] = {
                ...currentSlot,
                ...dimensions,
            };

            return { uploadedPhotoSlots: nextSlots };
        }),

    updateUploadedPhotoTransform: (index, transform) =>
        set((state) => {
            const currentSlot = state.uploadedPhotoSlots[index];

            if (!currentSlot) return {};

            const nextSlots = [...state.uploadedPhotoSlots];

            nextSlots[index] = {
                ...currentSlot,
                transform: {
                    ...currentSlot.transform,
                    ...transform,
                },
            };

            return { uploadedPhotoSlots: nextSlots };
        }),

    updateUploadedPhotoFrameSize: (index, frameSize) =>
        set((state) => {
            const currentSlot = state.uploadedPhotoSlots[index];

            if (!currentSlot) return {};
            if (
                currentSlot.frameWidth === frameSize.frameWidth &&
                currentSlot.frameHeight === frameSize.frameHeight
            ) {
                return {};
            }

            const nextSlots = [...state.uploadedPhotoSlots];

            nextSlots[index] = {
                ...currentSlot,
                frameWidth: frameSize.frameWidth,
                frameHeight: frameSize.frameHeight,
            };

            return { uploadedPhotoSlots: nextSlots };
        }),

    clearUploadedPhotoSlots: () =>
        set((state) => {
            state.uploadedPhotoSlots.forEach((slot) => {
                if (slot) revokeObjectUrl(slot.src);
            });
            state.filteredPhotos.forEach((photoUrl) => {
                if (!state.originalPhotos.includes(photoUrl)) {
                    revokeObjectUrl(photoUrl);
                }
            });
            revokeVideoClips(state.capturedVideoClips);
            revokeRenderedVideo(state.renderedVideo);

            return {
                uploadedPhotoSlots: createEmptyUploadSlots(state.numberOfShots),
                originalPhotos: [],
                filteredPhotos: [],
                capturedPhotos: [],
                capturedVideoClips: [],
                selectedFilter: "None",
                finalStripConfig: defaultFinalStripConfig,
                photoSource: null,
                downloadSessionId: createDownloadSessionId(),
                backendImageAsset: createEmptyBackendAsset(),
                backendVideoAsset: createEmptyBackendAsset(),
                renderedVideo: null,
                qrDownload: null,
                skipDownloadIntro: false,
            };
        }),

    replaceCapturedPhoto: (index, photo) =>
        set((state) => {
            const replacedOriginalPhoto = state.originalPhotos[index];
            const replacedFilteredPhoto = state.filteredPhotos[index];

            if (replacedOriginalPhoto && replacedOriginalPhoto !== photo) {
                revokeObjectUrl(replacedOriginalPhoto);
            }

            if (
                replacedFilteredPhoto &&
                replacedFilteredPhoto !== photo &&
                replacedFilteredPhoto !== replacedOriginalPhoto
            ) {
                revokeObjectUrl(replacedFilteredPhoto);
            }

            const nextPhotos = state.originalPhotos.map((currentPhoto, currentIndex) =>
                currentIndex === index ? photo : currentPhoto
            );
            revokeRenderedVideo(state.renderedVideo);

            return {
                originalPhotos: nextPhotos,
                filteredPhotos: nextPhotos,
                capturedPhotos: nextPhotos,
                selectedFilter: "None",
                renderedVideo: null,
                qrDownload: null,
            };
        }),

    replaceCapturedVideoClip: (index, clip) =>
        set((state) => {
            const nextClips = [...state.capturedVideoClips];
            const replacedClip = nextClips[index];

            if (replacedClip && replacedClip.src !== clip.src) {
                revokeObjectUrl(replacedClip.src);
            }

            nextClips[index] = clip;
            revokeRenderedVideo(state.renderedVideo);

            return {
                capturedVideoClips: nextClips,
                renderedVideo: null,
                qrDownload: null,
            };
        }),

    clearCapturedVideoClips: () =>
        set((state) => {
            revokeVideoClips(state.capturedVideoClips);
            revokeRenderedVideo(state.renderedVideo);

            return {
                capturedVideoClips: [],
                renderedVideo: null,
                qrDownload: null,
            };
        }),

    clearCapturedPhotos: () =>
        set((state) => {
            state.originalPhotos.forEach(revokeObjectUrl);
            state.filteredPhotos.forEach((photoUrl) => {
                if (!state.originalPhotos.includes(photoUrl)) {
                    revokeObjectUrl(photoUrl);
                }
            });
            revokeVideoClips(state.capturedVideoClips);
            revokeRenderedVideo(state.renderedVideo);

            return {
                originalPhotos: [],
                filteredPhotos: [],
                capturedPhotos: [],
                capturedVideoClips: [],
                uploadedPhotoSlots: createEmptyUploadSlots(state.numberOfShots),
                selectedFilter: "None",
                finalStripConfig: defaultFinalStripConfig,
                photoSource: null,
                downloadSessionId: createDownloadSessionId(),
                backendImageAsset: createEmptyBackendAsset(),
                backendVideoAsset: createEmptyBackendAsset(),
                renderedVideo: null,
                qrDownload: null,
                skipDownloadIntro: false,
            };
        }),

    setRetakePhotoIndex: (index) =>
        set({
            retakePhotoIndex: index,
        }),
}));
