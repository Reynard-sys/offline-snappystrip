"use client";

import { Link as LinkIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type CopyLinkButtonProps = {
    href: string;
    className?: string;
    iconClassName?: string;
};

function getAbsoluteUrl(href: string) {
    return new URL(href, window.location.origin).toString();
}

async function copyToClipboard(text: string) {
    if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const textarea = document.createElement("textarea");

    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
}

export default function CopyLinkButton({
    href,
    className = "mt-[calc(12/412*100vw)] flex h-[calc(44/412*100vw)] gap-[calc(8/412*100vw)] w-[calc(376/412*100vw)] items-center justify-center rounded-[calc(10/412*100vw)] bg-[#3D568F] font-happy text-[calc(20/412*100vw)] font-normal leading-8 text-white shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]",
    iconClassName = "w-[calc(20/412*100vw)] text-black",
}: CopyLinkButtonProps) {
    const [copied, setCopied] = useState(false);
    const copiedTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (copiedTimeoutRef.current !== null) {
                window.clearTimeout(copiedTimeoutRef.current);
            }
        };
    }, []);

    const handleCopy = async () => {
        await copyToClipboard(getAbsoluteUrl(href));
        setCopied(true);

        if (copiedTimeoutRef.current !== null) {
            window.clearTimeout(copiedTimeoutRef.current);
        }

        copiedTimeoutRef.current = window.setTimeout(() => {
            setCopied(false);
            copiedTimeoutRef.current = null;
        }, 1600);
    };

    return (
        <button
            type="button"
            onClick={handleCopy}
            className={className}
            aria-label={copied ? "Link copied" : "Copy link"}
        >
            <LinkIcon
                size={18}
                className={iconClassName}
            />
            {copied ? "Copied" : "Copy Link"}
        </button>
    );
}
