"use client";

import React from "react";

type PageBackgroundProps = {
    variant: "blue" | "pink";
};

export default function PageBackground({ variant }: PageBackgroundProps) {
    if (variant === "blue") {
        return (
            <div
                className="fixed inset-0 z-[-100] w-screen h-screen bg-[#e7ebff] blue-striped-main pointer-events-none"
            />
        );
    }
    
    if (variant === "pink") {
        return (
            <div
                className="fixed inset-0 z-[-100] w-screen h-screen bg-[#fbe6ee] create-striped-main pointer-events-none"
            />
        );
    }

    return null;
}

