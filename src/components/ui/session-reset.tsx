"use client";

import { useEffect } from "react";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

export default function SessionReset() {
    const clearCapturedPhotos = usePhotoboothSessionStore((state) => state.clearCapturedPhotos);
    const setRetakePhotoIndex = usePhotoboothSessionStore((state) => state.setRetakePhotoIndex);

    useEffect(() => {
        clearCapturedPhotos();
        setRetakePhotoIndex(null);
    }, [clearCapturedPhotos, setRetakePhotoIndex]);

    return null;
}
