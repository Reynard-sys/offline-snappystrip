"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthUser } from "@/hooks/use-auth-user";
import {
    clearCustomStripUploadFlow,
    EDITING_CUSTOM_STRIP_STORAGE_KEY,
    hasActiveCustomStripUploadFlow,
    startCustomStripUploadFlow,
} from "@/lib/custom-strip-upload-flow";

const GUEST_CUSTOM_STRIPS_STORAGE_KEY = "snapstrip:guest-custom-strips";
const MAX_GUEST_CUSTOM_STRIPS = 2;
const MAX_ACCOUNT_CUSTOM_STRIPS = 4;

type AccessStatus = "checking" | "allowed" | "redirecting";

const getGuestCustomStripCount = () => {
    try {
        const savedStrips = JSON.parse(
            window.sessionStorage.getItem(GUEST_CUSTOM_STRIPS_STORAGE_KEY) ?? "[]",
        );

        return Array.isArray(savedStrips) ? savedStrips.length : 0;
    } catch {
        return 0;
    }
};

const getAccountCustomStripCount = async () => {
    const response = await fetch("/api/collection", {
        cache: "no-store",
    });

    if (!response.ok) {
        throw new Error("Could not check account strip availability.");
    }

    const payload = await response.json() as { strips?: unknown };

    return Array.isArray(payload.strips) ? payload.strips.length : 0;
};

export default function CustomStripUploadRouteGuard({
    children,
}: {
    children: ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const { user, isLoading: isAuthLoading } = useAuthUser();
    const [accessStatus, setAccessStatus] = useState<AccessStatus>("checking");
    const hasAuthorizedCurrentPageRef = useRef(false);

    useEffect(() => {
        if (isAuthLoading || hasAuthorizedCurrentPageRef.current) return;

        let cancelled = false;
        const ownerId = user?.id ?? null;

        const allowAccess = () => {
            if (!cancelled) {
                hasAuthorizedCurrentPageRef.current = true;
                setAccessStatus("allowed");
            }
        };

        const checkAccess = async () => {
            let hasActiveFlow = hasActiveCustomStripUploadFlow(ownerId);
            const isEditingExistingStrip = Boolean(
                window.sessionStorage.getItem(EDITING_CUSTOM_STRIP_STORAGE_KEY),
            );

            if (!hasActiveFlow && ownerId !== null && hasActiveCustomStripUploadFlow(null)) {
                startCustomStripUploadFlow(ownerId);
                hasActiveFlow = true;
            }

            if (isEditingExistingStrip) {
                startCustomStripUploadFlow(ownerId);

                if (pathname === "/final") {
                    clearCustomStripUploadFlow();
                }

                allowAccess();
                return;
            }

            if (hasActiveFlow) {
                if (pathname === "/final") {
                    clearCustomStripUploadFlow();
                }

                allowAccess();
                return;
            }

            try {
                const savedStripCount = user
                    ? await getAccountCustomStripCount()
                    : getGuestCustomStripCount();
                const uploadLimit = user
                    ? MAX_ACCOUNT_CUSTOM_STRIPS
                    : MAX_GUEST_CUSTOM_STRIPS;

                if (cancelled) return;

                if (savedStripCount >= uploadLimit) {
                    setAccessStatus("redirecting");
                    router.replace("/custom");
                    return;
                }

                startCustomStripUploadFlow(ownerId);

                if (pathname === "/final") {
                    clearCustomStripUploadFlow();
                }

                allowAccess();
            } catch {
                if (cancelled) return;

                setAccessStatus("redirecting");
                router.replace("/custom");
            }
        };

        void checkAccess();

        return () => {
            cancelled = true;
        };
    }, [isAuthLoading, pathname, router, user]);

    if (accessStatus !== "allowed") {
        return (
            <div
                role="status"
                className="flex min-h-screen w-full items-center justify-center bg-[#e7ebff] px-6 text-center"
            >
                <p className="font-quicksand text-sm font-bold text-[#4F4448]">
                    {accessStatus === "redirecting"
                        ? "Your strip collection is full. Returning to Custom..."
                        : "Checking strip upload availability..."}
                </p>
            </div>
        );
    }

    return children;
}
