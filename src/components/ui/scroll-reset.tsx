"use client";

import { useEffect } from "react";

export default function ScrollReset() {
    useEffect(() => {
        if ("scrollRestoration" in window.history) {
            window.history.scrollRestoration = "manual";
        }

        document.documentElement.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);

        requestAnimationFrame(() => {
            document.documentElement.style.scrollBehavior = "";
        });
    }, []);

    return null;
}
