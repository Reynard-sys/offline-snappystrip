"use client";

import Image from "next/image";
import UploadContainer from "@/components/ui/upload-container";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";
import ActionButton from "@/components/ui/action-button";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createObjectUrl } from "@/lib/object-url";
import { getIntendedEditorRoute } from "@/lib/intended-editor";
import { optimizeUploadedImage } from "@/lib/optimize-uploaded-image";
import Zoom from "@/components/ui/zoom";
import SnappyConfirmationModal from "@/components/ui/snappy-confirmation-modal";
import ResponsiveNavbar from "@/components/ui/responsive-navbar";
import PageBackground from "@/components/ui/page-background";

const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;

const loadImageDimensions = (src: string) =>
    new Promise<{ naturalWidth: number; naturalHeight: number }>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => {
            resolve({
                naturalWidth: image.naturalWidth,
                naturalHeight: image.naturalHeight,
            });
        };
        image.onerror = reject;
        image.src = src;
    });

// =============================================================
// MOBILE SUBVIEW
// =============================================================
function MobileUpload() {
    const router = useRouter();
    const [uploadNotices, setUploadNotices] = useState<Record<number, string>>({});
    const [isFileTooLargeModalOpen, setIsFileTooLargeModalOpen] = useState(false);

    const {
        numberOfShots,
        originalPhotos,
        selectedMode,
        uploadedPhotoSlots,
        setRetakePhotoIndex,
        clearCapturedPhotos,
        setUploadedPhotoSlot,
        updateUploadedPhotoDimensions,
        updateUploadedPhotoTransform,
        updateUploadedPhotoFrameSize,
    } = usePhotoboothSessionStore();

    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    const isUploadComplete = Array.from({ length: numberOfShots }).every(
        (_, index) => Boolean(originalPhotos[index])
    );

    const handleUpload = async (index: number, file: File) => {
        let uploadFile = file;

        try {
            const optimized = await optimizeUploadedImage(file);
            uploadFile = optimized.file;
        } catch {
        }

        if (uploadFile.size > MAX_UPLOAD_SIZE_BYTES) {
            setIsFileTooLargeModalOpen(true);
            return;
        }

        const photoUrl = createObjectUrl(uploadFile);
        const photoId = `${uploadFile.name}-${uploadFile.lastModified}-${crypto.randomUUID()}`;

        setUploadedPhotoSlot(index, {
            id: photoId,
            src: photoUrl,
            naturalWidth: 0,
            naturalHeight: 0,
            frameWidth: 350,
            frameHeight: 350 / frameAspectRatio,
            transform: { x: 0, y: 0, scale: 1 },
        });

        setRetakePhotoIndex(null);
        setUploadNotices((currentNotices) => {
            const nextNotices = { ...currentNotices };
            delete nextNotices[index];

            return nextNotices;
        });

        try {
            const dims = await loadImageDimensions(photoUrl);
            updateUploadedPhotoDimensions(index, photoId, dims);
        } catch {
            setUploadNotices((currentNotices) => ({
                ...currentNotices,
                [index]: "Preview loaded, but exact crop sizing could not be read.",
            }));
        }
    };

    const handleTransformChange = (index: number, transform: { x: number; y: number; scale: number }) => {
        updateUploadedPhotoTransform(index, transform);
    };

    return (
        <>
            <section className="w-full flex relative h-auto pb-[calc(80/412*100vw)] justify-center overflow-hidden">
                <div className="flex flex-col justify-start items-center gap-[calc(32/412*100vw)]">
                    <div className="flex flex-col justify-center items-center -mt-[calc(42/412*100vw)] gap-[calc(4/412*100vw)]">
                        <Image
                            src="/ui/upload-title.webp"
                            alt="Upload Title"
                            width={447}
                            height={180}
                            priority
                            className="w-[calc(148/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] text-center">
                            Drop in your favorite photos straight from<br />your camera roll
                        </h2>
                    </div>
                    <div className="flex flex-col gap-[calc(12/412*100vw)]">
                        {Array.from({ length: numberOfShots }).map((_, index) => (
                            <div key={index} className="flex flex-col gap-[calc(4/412*100vw)]">
                                <UploadContainer
                                    photoUrl={originalPhotos[index]}
                                    initialTransform={uploadedPhotoSlots[index]?.transform}
                                    aspectRatio={frameAspectRatio}
                                    onUpload={(file) => handleUpload(index, file)}
                                    onTransformChange={(t) => handleTransformChange(index, t)}
                                    onFrameSizeChange={(frameSize) => updateUploadedPhotoFrameSize(index, frameSize)}
                                />
                                {uploadNotices[index] && (
                                    <p className="w-[calc(350/412*100vw)] text-center text-[#B3261E] font-quicksand font-bold text-[calc(11/412*100vw)] leading-[calc(16/412*100vw)]">
                                        {uploadNotices[index]}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col justify-center items-center w-full gap-[calc(12/412*100vw)]">
                        <button
                            type="button"
                            disabled={!isUploadComplete}
                            onClick={() => router.push(getIntendedEditorRoute())}
                        >
                            <ActionButton
                                width="w-[calc(350/412*100vw)]"
                                height="h-[calc(40/412*100vw)]"
                                color={isUploadComplete ? "bg-[#3D568F]" : "bg-[#F6F6F6]"}
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-white text-[calc(16/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                    Next
                                </h3>
                            </ActionButton>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                clearCapturedPhotos();
                                setRetakePhotoIndex(null);
                                setUploadNotices({});
                            }}
                        >
                            <ActionButton
                                width="w-[calc(350/412*100vw)]"
                                height="h-[calc(40/412*100vw)]"
                                color="bg-[#FABAC8]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-white text-[calc(16/412*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                    Clear All
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </section>
            {isFileTooLargeModalOpen && (
                <SnappyConfirmationModal
                    title="File Too Large"
                    message={(
                        <p>
                            Upload failed. Please choose a photo 5 MB or smaller.
                        </p>
                    )}
                    confirmLabel="Got it"
                    onCancel={() => setIsFileTooLargeModalOpen(false)}
                />
            )}
        </>
    );
}

// =============================================================
// TABLET SUBVIEW
// =============================================================
function TabletUpload() {
    const router = useRouter();
    const [uploadNotices, setUploadNotices] = useState<Record<number, string>>({});
    const [isFileTooLargeModalOpen, setIsFileTooLargeModalOpen] = useState(false);

    const {
        numberOfShots,
        originalPhotos,
        selectedMode,
        uploadedPhotoSlots,
        setRetakePhotoIndex,
        clearCapturedPhotos,
        setUploadedPhotoSlot,
        updateUploadedPhotoDimensions,
        updateUploadedPhotoTransform,
        updateUploadedPhotoFrameSize,
    } = usePhotoboothSessionStore();

    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    const isUploadComplete = Array.from({ length: numberOfShots }).every(
        (_, index) => Boolean(originalPhotos[index])
    );

    const handleUpload = async (index: number, file: File) => {
        let uploadFile = file;

        try {
            const optimized = await optimizeUploadedImage(file);
            uploadFile = optimized.file;
        } catch {
        }

        if (uploadFile.size > MAX_UPLOAD_SIZE_BYTES) {
            setIsFileTooLargeModalOpen(true);
            return;
        }

        const photoUrl = createObjectUrl(uploadFile);
        const photoId = `${uploadFile.name}-${uploadFile.lastModified}-${crypto.randomUUID()}`;

        setUploadedPhotoSlot(index, {
            id: photoId,
            src: photoUrl,
            naturalWidth: 0,
            naturalHeight: 0,
            frameWidth: 350,
            frameHeight: 350 / frameAspectRatio,
            transform: { x: 0, y: 0, scale: 1 },
        });

        setRetakePhotoIndex(null);
        setUploadNotices((currentNotices) => {
            const nextNotices = { ...currentNotices };
            delete nextNotices[index];

            return nextNotices;
        });

        try {
            const dims = await loadImageDimensions(photoUrl);
            updateUploadedPhotoDimensions(index, photoId, dims);
        } catch {
            setUploadNotices((currentNotices) => ({
                ...currentNotices,
                [index]: "Preview loaded, but exact crop sizing could not be read.",
            }));
        }
    };

    const handleTransformChange = (index: number, transform: { x: number; y: number; scale: number }) => {
        updateUploadedPhotoTransform(index, transform);
    };

    return (
        <>
            <section className="w-full flex relative h-auto pb-[calc(80/834*100vw)] justify-center overflow-hidden">
                <div className="flex flex-col justify-start items-center gap-[calc(40/834*100vw)]">
                    <div className="flex flex-col justify-center items-center -mt-[calc(16/834*100vw)] gap-[calc(12/834*100vw)]">
                        <Image
                            src="/ui/upload-title.webp"
                            alt="Upload Title"
                            width={462}
                            height={99}
                            priority
                            className="w-[calc(176/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] text-center">
                            Drop in your favorite photos straight from<br />your camera roll
                        </h2>
                    </div>
                    <div className="flex flex-col gap-[calc(12/834*100vw)]">
                        {Array.from({ length: numberOfShots }).map((_, index) => (
                            <div key={index} className="flex flex-col gap-[calc(4/834*100vw)]">
                                <UploadContainer
                                    photoUrl={originalPhotos[index]}
                                    initialTransform={uploadedPhotoSlots[index]?.transform}
                                    aspectRatio={frameAspectRatio}
                                    onUpload={(file) => handleUpload(index, file)}
                                    onTransformChange={(t) => handleTransformChange(index, t)}
                                    onFrameSizeChange={(frameSize) => updateUploadedPhotoFrameSize(index, frameSize)}
                                />
                                {uploadNotices[index] && (
                                    <p className="w-[calc(350/834*100vw)] text-center text-[#B3261E] font-quicksand font-bold text-[calc(11/834*100vw)] leading-[calc(16/834*100vw)]">
                                        {uploadNotices[index]}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col justify-center items-center w-full gap-[calc(12/834*100vw)]">
                        <button
                            type="button"
                            disabled={!isUploadComplete}
                            onClick={() => router.push(getIntendedEditorRoute())}
                        >
                            <ActionButton
                                width="w-[calc(565/834*100vw)]"
                                height="h-[calc(53/834*100vw)]"
                                color={isUploadComplete ? "bg-[#3D568F]" : "bg-[#F6F6F6]"}
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                    Next
                                </h3>
                            </ActionButton>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                clearCapturedPhotos();
                                setRetakePhotoIndex(null);
                                setUploadNotices({});
                            }}
                        >
                            <ActionButton
                                width="w-[calc(565/834*100vw)]"
                                height="h-[calc(53/834*100vw)]"
                                color="bg-[#FABAC8]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-white text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                    Clear All
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </section>
            {isFileTooLargeModalOpen && (
                <SnappyConfirmationModal
                    title="File Too Large"
                    message={(
                        <p>
                            Upload failed. Please choose a photo 5 MB or smaller.
                        </p>
                    )}
                    confirmLabel="Got it"
                    onCancel={() => setIsFileTooLargeModalOpen(false)}
                />
            )}
        </>
    );
}

// =============================================================
// DESKTOP SUBVIEW
// =============================================================
function DesktopUpload() {
    const router = useRouter();
    const [uploadNotices, setUploadNotices] = useState<Record<number, string>>({});
    const [isFileTooLargeModalOpen, setIsFileTooLargeModalOpen] = useState(false);
    const [activeResizeIndex, setActiveResizeIndex] = useState<number | null>(null);

    const {
        numberOfShots,
        originalPhotos,
        selectedMode,
        uploadedPhotoSlots,
        setRetakePhotoIndex,
        clearCapturedPhotos,
        setUploadedPhotoSlot,
        updateUploadedPhotoDimensions,
        updateUploadedPhotoTransform,
        updateUploadedPhotoFrameSize,
    } = usePhotoboothSessionStore();

    const frameAspectRatio = selectedMode === "IG story" ? 16 / 9 : 14 / 9;

    const isUploadComplete = Array.from({ length: numberOfShots }).every(
        (_, index) => Boolean(originalPhotos[index])
    );
    const activePhotoSlot = activeResizeIndex === null
        ? null
        : uploadedPhotoSlots[activeResizeIndex];
    const zoom = Math.round(
        Math.min(100, Math.max(0, ((activePhotoSlot?.transform.scale ?? 1) - 1) * 100)),
    );

    const handleUpload = async (index: number, file: File) => {
        let uploadFile = file;

        try {
            const optimized = await optimizeUploadedImage(file);
            uploadFile = optimized.file;
        } catch {
        }

        if (uploadFile.size > MAX_UPLOAD_SIZE_BYTES) {
            setIsFileTooLargeModalOpen(true);
            return;
        }

        const photoUrl = createObjectUrl(uploadFile);
        const photoId = `${uploadFile.name}-${uploadFile.lastModified}-${crypto.randomUUID()}`;

        setUploadedPhotoSlot(index, {
            id: photoId,
            src: photoUrl,
            naturalWidth: 0,
            naturalHeight: 0,
            frameWidth: 350,
            frameHeight: 350 / frameAspectRatio,
            transform: { x: 0, y: 0, scale: 1 },
        });

        setRetakePhotoIndex(null);
        setUploadNotices((currentNotices) => {
            const nextNotices = { ...currentNotices };
            delete nextNotices[index];

            return nextNotices;
        });

        try {
            const dims = await loadImageDimensions(photoUrl);
            updateUploadedPhotoDimensions(index, photoId, dims);
        } catch {
            setUploadNotices((currentNotices) => ({
                ...currentNotices,
                [index]: "Preview loaded, but exact crop sizing could not be read.",
            }));
        }
    };

    const handleTransformChange = (index: number, transform: { x: number; y: number; scale: number }) => {
        updateUploadedPhotoTransform(index, transform);
    };

    const handleEditingChange = (index: number, isEditing: boolean) => {
        setActiveResizeIndex((currentIndex) => {
            if (isEditing) return index;
            return currentIndex === index ? null : currentIndex;
        });
    };

    const handleZoomChange = (nextZoom: number) => {
        if (activeResizeIndex === null) return;

        const clampedZoom = Math.min(100, Math.max(0, nextZoom));

        updateUploadedPhotoTransform(activeResizeIndex, {
            scale: 1 + clampedZoom / 100,
        });
    };

    return (
        <>
            <section className="w-full flex relative h-auto pb-[calc(80/1440*var(--dw))] justify-center overflow-hidden">
                <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                    <div className="flex flex-col justify-center items-center -mt-[calc(16/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                        <Image
                            src="/ui/upload-title.webp"
                            alt="Upload Title"
                            width={462}
                            height={99}
                            priority
                            className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(40/1440*var(--dw))]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                            Drop in your favorite photos straight from<br />your camera roll
                        </h2>
                    </div>
                    <div className="flex justify-center items-center gap-[calc(45/1440*var(--dw))]">
                        <div className="flex flex-col gap-[calc(12/1440*var(--dw))]">
                            {Array.from({ length: numberOfShots }).map((_, index) => (
                                <div key={index} className="flex flex-col gap-[calc(4/1440*var(--dw))]">
                                    <UploadContainer
                                        photoUrl={originalPhotos[index]}
                                        initialTransform={uploadedPhotoSlots[index]?.transform}
                                        controlledScale={uploadedPhotoSlots[index]?.transform.scale}
                                        maxScale={2}
                                        aspectRatio={frameAspectRatio}
                                        width={selectedMode === "Standard 4"
                                            ? "calc(300/1440*var(--dw))"
                                            : "calc(349/1440*var(--dw))"}
                                        onUpload={(file) => handleUpload(index, file)}
                                        onEditingChange={(isEditing) => handleEditingChange(index, isEditing)}
                                        onTransformChange={(t) => handleTransformChange(index, t)}
                                        onFrameSizeChange={(frameSize) => updateUploadedPhotoFrameSize(index, frameSize)}
                                    />
                                    {uploadNotices[index] && (
                                        <p className="w-[calc(350/1440*var(--dw))] text-center text-[#B3261E] font-quicksand font-bold text-[calc(11/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                            {uploadNotices[index]}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-col justify-center items-center w-full gap-[calc(24/1440*var(--dw))]">
                            <Image
                                src="/ui/desktop-download-snappy.webp"
                                alt="Snappy"
                                width={528}
                                height={374}
                                className="w-[calc(580/1440*var(--dw))]"
                            />
                            <Zoom
                                value={zoom}
                                disabled={!activePhotoSlot}
                                title={activeResizeIndex === null ? "Click Uploaded Image to zoom" : `Image ${activeResizeIndex + 1}`}
                                onChange={handleZoomChange}
                                width="w-[calc(580/1440*var(--dw))]"
                            />
                            <button
                                type="button"
                                disabled={!isUploadComplete}
                                onClick={() => router.push(getIntendedEditorRoute())}
                            >
                                <ActionButton
                                    width="w-[calc(580/1440*var(--dw))]"
                                    height="h-[calc(53/1440*var(--dw))]"
                                    color={isUploadComplete ? "bg-[#3D568F]" : "bg-[#F6F6F6]"}
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        Next
                                    </h3>
                                </ActionButton>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    clearCapturedPhotos();
                                    setRetakePhotoIndex(null);
                                    setUploadNotices({});
                                    setActiveResizeIndex(null);
                                }}
                            >
                                <ActionButton
                                    width="w-[calc(580/1440*var(--dw))]"
                                    height="h-[calc(53/1440*var(--dw))]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        Clear All
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </section>
            {isFileTooLargeModalOpen && (
                <SnappyConfirmationModal
                    title="File Too Large"
                    message={(
                        <p>
                            Upload failed. Please choose a photo 5 MB or smaller.
                        </p>
                    )}
                    confirmLabel="Got it"
                    onCancel={() => setIsFileTooLargeModalOpen(false)}
                />
            )}
        </>
    );
}

// =============================================================
// MAIN CONSOLIDATED EXPORT
// =============================================================
export default function UploadView() {
    return (
        <div className="w-full lg:max-w-[1920px] mx-auto relative">
            {/* Desktop Page Background */}
            <div className="hidden lg:block">
                <PageBackground variant="pink" />
            </div>

            {/* Viewport-responsive Sticky Navbars */}
            <ResponsiveNavbar />

            {/* Main responsive upload container */}
            <main id="home" className="create-striped-main flex min-h-screen flex-col items-center bg-[#fbe6ee]">
                <div className="block md:hidden w-full">
                    <MobileUpload />
                </div>
                <div className="hidden md:block lg:hidden w-full">
                    <TabletUpload />
                </div>
                <div className="hidden lg:block w-full">
                    <DesktopUpload />
                </div>
            </main>
        </div>
    );
}
