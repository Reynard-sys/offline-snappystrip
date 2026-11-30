"use client";

import {
    createContext,
    type Dispatch,
    type ReactNode,
    type SetStateAction,
    useContext,
    useState,
} from "react";
import { usePhotoboothSessionStore } from "@/stores/photobooth-session-store";

type StateSetter<T> = Dispatch<SetStateAction<T>>;

type MinimalistEditorDraft = {
    selectedSlotIndex: number;
    setSelectedSlotIndex: StateSetter<number>;
    slotShapes: Record<number, string>;
    setSlotShapes: StateSetter<Record<number, string>>;
    selectedStripColor: string;
    setSelectedStripColor: StateSetter<string>;
    selectedBorderColor: string;
    setSelectedBorderColor: StateSetter<string>;
    stripHue: number;
    setStripHue: StateSetter<number>;
    stripTone: number;
    setStripTone: StateSetter<number>;
    borderHue: number;
    setBorderHue: StateSetter<number>;
    borderTone: number;
    setBorderTone: StateSetter<number>;
    borderThickness: number;
    setBorderThickness: StateSetter<number>;
    openCustomization: string | null;
    setOpenCustomization: StateSetter<string | null>;
    isStripModalOpen: boolean;
    setIsStripModalOpen: StateSetter<boolean>;
    isBorderModalOpen: boolean;
    setIsBorderModalOpen: StateSetter<boolean>;
};

const MinimalistEditorDraftContext = createContext<MinimalistEditorDraft | null>(null);

const getColorHue = (color: string) => {
    const hslMatch = color.match(/^hsl\(\s*(-?\d+(?:\.\d+)?)/i);

    if (hslMatch) {
        return Math.round(((Number(hslMatch[1]) % 360) + 360) % 360);
    }

    const cleaned = color.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
    if (cleaned.length !== 6 || cleaned.toUpperCase() === "FFFFFF") return 0;
    if (cleaned === "000000") return 360;

    const red = parseInt(cleaned.slice(0, 2), 16) / 255;
    const green = parseInt(cleaned.slice(2, 4), 16) / 255;
    const blue = parseInt(cleaned.slice(4, 6), 16) / 255;
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const delta = max - min;

    if (delta === 0) return 0;

    let hue = 0;
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;

    return Math.round((hue * 60 + 360) % 360);
};

export function MinimalistEditorDraftProvider({ children }: { children: ReactNode }) {
    const finalStripConfig = usePhotoboothSessionStore((state) => state.finalStripConfig);
    const savedConfig = finalStripConfig.editorMode === "minimalist" ? finalStripConfig : null;
    const initialStripColor = savedConfig?.backgroundColor ?? "#FFFFFF";
    const initialBorderColor = savedConfig?.borderColor ?? "#FFFFFF";

    const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
    const [slotShapes, setSlotShapes] = useState<Record<number, string>>(savedConfig?.slotShapes ?? {});
    const [selectedStripColor, setSelectedStripColor] = useState(initialStripColor);
    const [selectedBorderColor, setSelectedBorderColor] = useState(initialBorderColor);
    const [stripHue, setStripHue] = useState(() => getColorHue(initialStripColor));
    const [stripTone, setStripTone] = useState(50);
    const [borderHue, setBorderHue] = useState(() => getColorHue(initialBorderColor));
    const [borderTone, setBorderTone] = useState(50);
    const [borderThickness, setBorderThickness] = useState(savedConfig?.borderThickness ?? 0);
    const [openCustomization, setOpenCustomization] = useState<string | null>("shape");
    const [isStripModalOpen, setIsStripModalOpen] = useState(false);
    const [isBorderModalOpen, setIsBorderModalOpen] = useState(false);

    return (
        <MinimalistEditorDraftContext.Provider
            value={{
                selectedSlotIndex,
                setSelectedSlotIndex,
                slotShapes,
                setSlotShapes,
                selectedStripColor,
                setSelectedStripColor,
                selectedBorderColor,
                setSelectedBorderColor,
                stripHue,
                setStripHue,
                stripTone,
                setStripTone,
                borderHue,
                setBorderHue,
                borderTone,
                setBorderTone,
                borderThickness,
                setBorderThickness,
                openCustomization,
                setOpenCustomization,
                isStripModalOpen,
                setIsStripModalOpen,
                isBorderModalOpen,
                setIsBorderModalOpen,
            }}
        >
            {children}
        </MinimalistEditorDraftContext.Provider>
    );
}

export function useMinimalistEditorDraft() {
    const draft = useContext(MinimalistEditorDraftContext);

    if (!draft) {
        throw new Error("useMinimalistEditorDraft must be used within MinimalistEditorDraftProvider");
    }

    return draft;
}
