"use client";

import { useEffect, useState } from "react";

type ExpirationCountdownProps = {
    expiresAt: string;
    initialRemainingSeconds: number;
};

function getRemainingSeconds(expiresAt: string) {
    const remainingMilliseconds = new Date(expiresAt).getTime() - Date.now();

    return Math.max(0, Math.ceil(remainingMilliseconds / 1000));
}

function formatCountdown(totalSeconds: number) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [hours, minutes, seconds]
        .map((value) => value.toString().padStart(2, "0"))
        .join(":");
}

export default function ExpirationCountdown({
    expiresAt,
    initialRemainingSeconds,
}: ExpirationCountdownProps) {
    const [remainingSeconds, setRemainingSeconds] = useState(initialRemainingSeconds);

    useEffect(() => {
        const updateCountdown = () => {
            setRemainingSeconds(getRemainingSeconds(expiresAt));
        };

        updateCountdown();
        const intervalId = window.setInterval(updateCountdown, 1000);

        return () => window.clearInterval(intervalId);
    }, [expiresAt]);

    return (
        <time
            dateTime={expiresAt}
            className="tabular-nums"
            aria-label={`${formatCountdown(remainingSeconds)} remaining`}
        >
            {formatCountdown(remainingSeconds)}
        </time>
    );
}
