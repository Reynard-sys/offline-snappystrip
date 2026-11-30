"use client";

import Link from "next/link";
import ActionButton from "@/components/ui/action-button";
import CollabStripPicker from "@/components/ui/collab-strip-picker";
import Pagination from "@/components/ui/pagination";
import PremadeStripPreview from "@/components/ui/premade-strip-preview";
import TabletPreview from "@/components/ui/preview-tablet";
import type { CollabEditor } from "../hooks/use-collab-editor";

interface TabletCollabProps {
    editor: CollabEditor;
}

export default function TabletCollab({ editor }: TabletCollabProps) {
    return (
        <section className="relative mb-[calc(60/834*100vw)] flex h-auto w-full justify-center overflow-hidden pb-[calc(10/834*100vw)]">
            <div className="mt-[calc(40/834*100vw)] flex flex-col items-center justify-start gap-[calc(24/834*100vw)]">
                <div className="flex flex-col items-center justify-center gap-[calc(24/834*100vw)]">
                    <TabletPreview>
                        {editor.selectedStrip && (
                            <PremadeStripPreview
                                strip={editor.selectedStrip}
                                photos={editor.filteredPhotos}
                                uploadedPhotoSlots={editor.photoSource === "upload" ? editor.uploadedPhotoSlots : undefined}
                                previewWidth={editor.previewWidth}
                            />
                        )}
                    </TabletPreview>
                    <div className="mt-[calc(-24/834*100vw)] flex w-full flex-col items-center justify-center gap-[calc(24/834*100vw)]">
                        <CollabStripPicker
                            strips={editor.stripsForMode}
                            selectedStripId={editor.selectedStripId}
                            onSelectStrip={editor.setSelectedStripId}
                        />
                        <Pagination
                            choices={editor.filterNames}
                            title="Filter"
                            width="w-[calc(554/834*100vw)]"
                            pt="calc(18/834*100vw)"
                            pl="calc(18/834*100vw)"
                            pr="calc(18/834*100vw)"
                            pb="calc(18/834*100vw)"
                            rounded="rounded-[calc(8/834*100vw)]"
                            columns={3}
                            rows={2}
                            columnGap="calc(12/834*100vw)"
                            rowGap="calc(18/834*100vw)"
                            value={editor.selectedFilter}
                            onChange={editor.handleFilterChange}
                        />
                        <div className="mt-[calc(28/834*100vw)] flex w-full flex-col items-center justify-center gap-[calc(12/834*100vw)]">
                            <Link href="/download" onClick={editor.handleNext} className="w-full">
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(53/834*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-[calc(24/834*100vw)] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                        Next
                                    </h3>
                                </ActionButton>
                            </Link>
                            <button type="button" onClick={editor.handlePhotoChange} className="w-full">
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(53/834*100vw)]"
                                    color="bg-[#FABAC8]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-[calc(24/834*100vw)] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                        {editor.photoSource === "upload" ? "Replace" : "Retake"}
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
