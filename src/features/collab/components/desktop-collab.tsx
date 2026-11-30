"use client";

import Link from "next/link";
import ActionButton from "@/components/ui/action-button";
import CollabStripPicker from "@/components/ui/collab-strip-picker";
import Pagination from "@/components/ui/pagination";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import DesktopEditPreview from "@/components/ui/preview-edit-desktop";
import type { CollabEditor } from "../hooks/use-collab-editor";

interface DesktopCollabProps {
    editor: CollabEditor;
}

export default function DesktopCollab({ editor }: DesktopCollabProps) {
    return (
        <section className="relative mb-[calc(60/1440*var(--dw))] flex h-auto w-full justify-center overflow-hidden pb-[calc(10/1440*var(--dw))]">
            <div className="mt-[calc(40/1440*var(--dw))] flex items-start justify-start gap-[calc(24/1440*var(--dw))]">
                <div className="flex flex-col items-start justify-center gap-[calc(40/1440*var(--dw))]">
                    <DesktopEditPreview>
                        {editor.selectedStrip && (
                            <PremadeStripPreview
                                strip={editor.selectedStrip}
                                photos={editor.filteredPhotos}
                                uploadedPhotoSlots={editor.photoSource === "upload" ? editor.uploadedPhotoSlots : undefined}
                                previewWidth={editor.previewWidth}
                            />
                        )}
                    </DesktopEditPreview>
                    <div className="h-[calc(90/1440*var(--dw))]" aria-hidden="true" />
                </div>
                <div className="flex w-full flex-col items-center justify-center gap-[calc(24/1440*var(--dw))]">
                    <CollabStripPicker
                        strips={editor.stripsForMode}
                        selectedStripId={editor.selectedStripId}
                        onSelectStrip={editor.setSelectedStripId}
                    />
                    <Pagination
                        choices={editor.filterNames}
                        title="Filter"
                        width="w-[calc(575/1440*var(--dw))]"
                        pt="calc(18/1440*var(--dw))"
                        pl="calc(18/1440*var(--dw))"
                        pr="calc(18/1440*var(--dw))"
                        pb="calc(18/1440*var(--dw))"
                        rounded="rounded-[calc(8/1440*var(--dw))]"
                        columns={3}
                        rows={2}
                        columnGap="calc(12/1440*var(--dw))"
                        rowGap="calc(18/1440*var(--dw))"
                        value={editor.selectedFilter}
                        onChange={editor.handleFilterChange}
                    />
                    <div className="mt-[calc(28/1440*var(--dw))] flex w-full flex-col items-center justify-center gap-[calc(12/1440*var(--dw))]">
                        <Link href="/download" onClick={editor.handleNext} className="w-full">
                            <ActionButton
                                width="w-full"
                                height="h-[calc(40/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-[calc(24/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                    Next
                                </h3>
                            </ActionButton>
                        </Link>
                        <button type="button" onClick={editor.handlePhotoChange} className="w-full">
                            <ActionButton
                                width="w-full"
                                height="h-[calc(40/1440*var(--dw))]"
                                color="bg-[#FABAC8]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="font-happy text-[calc(24/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                    {editor.photoSource === "upload" ? "Replace" : "Retake"}
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
