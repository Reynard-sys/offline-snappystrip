"use client";

import { useEffect } from "react";

export default function ImageDragGuard() {
    useEffect(() => {
        const disableImageDrag = (root: ParentNode) => {
            root.querySelectorAll("img").forEach((image) => {
                image.draggable = false;
            });
        };

        const handleDragStart = (event: DragEvent) => {
            if (event.target instanceof HTMLImageElement) {
                event.preventDefault();
            }
        };

        disableImageDrag(document);
        document.addEventListener("dragstart", handleDragStart, true);

        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node instanceof HTMLImageElement) {
                        node.draggable = false;
                        return;
                    }

                    if (node instanceof Element) {
                        disableImageDrag(node);
                    }
                });
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });

        return () => {
            observer.disconnect();
            document.removeEventListener("dragstart", handleDragStart, true);
        };
    }, []);

    return null;
}
