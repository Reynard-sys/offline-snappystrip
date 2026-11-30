"use client";

import Link from "next/link";
import ActionButton from "@/components/ui/action-button";
import CollabStripPicker from "@/components/ui/collab-strip-picker";
import Pagination from "@/components/ui/pagination";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import Preview from "@/components/ui/preview";
import type { CollabEditor } from "../hooks/use-collab-editor";

interface MobileCollabProps {
    editor: CollabEditor;
}

export default function MobileCollab({ editor }: MobileCollabProps) {
    return (
        <section className="relative mb-[calc(60/412*100vw)] flex h-auto w-full justify-center overflow-hidden pb-[calc(10/412*100vw)]">
            <div className="flex flex-col items-center justify-start gap-[calc(24/412*100vw)]">
                <div className="mt-[calc(40/412*100vw)] flex flex-col items-center justify-center gap-[calc(24/412*100vw)]">
                    <Preview>
                        {editor.selectedStrip && (
                            <PremadeStripPreview
                                strip={editor.selectedStrip}
                                photos={editor.filteredPhotos}
                                uploadedPhotoSlots={editor.photoSource === "upload" ? editor.uploadedPhotoSlots : undefined}
                                previewWidth={editor.previewWidth}
                            />
                        )}
                    </Preview>
                    <div className="flex w-full flex-col items-center justify-center gap-[calc(24/412*100vw)]">
                        <CollabStripPicker
                            strips={editor.stripsForMode}
                            selectedStripId={editor.selectedStripId}
                            onSelectStrip={editor.setSelectedStripId}
                        />
                        <Pagination
                            choices={editor.filterNames}
                            title="Filter"
                            width="w-[calc(360/412*100vw)]"
                            pt="calc(18/412*100vw)"
                            pl="calc(18/412*100vw)"
                            pr="calc(18/412*100vw)"
                            pb="calc(18/412*100vw)"
                            rounded="rounded-[calc(8/412*100vw)]"
                            columns={3}
                            rows={2}
                            columnGap="calc(11/412*100vw)"
                            rowGap="calc(18/412*100vw)"
                            value={editor.selectedFilter}
                            onChange={editor.handleFilterChange}
                        />
                    </div>
                </div>
                <div className="mt-[calc(16/412*100vw)] flex w-full flex-col items-center justify-center gap-[calc(12/412*100vw)]">
                    <Link href="/download" onClick={editor.handleNext} className="w-full">
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-[calc(18/412*100vw)] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                Next
                            </h3>
                        </ActionButton>
                    </Link>
                    <button type="button" onClick={editor.handlePhotoChange} className="w-full">
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#FABAC8]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="font-happy text-[calc(18/412*100vw)] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                                {editor.photoSource === "upload" ? "Replace" : "Retake"}
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
