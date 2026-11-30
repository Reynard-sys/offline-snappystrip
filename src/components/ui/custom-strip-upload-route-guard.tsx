"use client";

import { type ReactNode, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuthUser } from "@/hooks/use-auth-user";
import {
    clearCustomStripUploadFlow,
    startCustomStripUploadFlow,
} from "@/lib/custom-strip-upload-flow";

export default function CustomStripUploadRouteGuard({
    children,
}: {
    children: ReactNode;
}) {
    const pathname = usePathname();
    const { user, isLoading: isAuthLoading } = useAuthUser();

    useEffect(() => {
        if (isAuthLoading) return;

        const ownerId = user?.id ?? null;

        if (pathname === "/final") {
            clearCustomStripUploadFlow();
            return;
        }

        startCustomStripUploadFlow(ownerId);
    }, [isAuthLoading, pathname, user]);

    return children;
}
