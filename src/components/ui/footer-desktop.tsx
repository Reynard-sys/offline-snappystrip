"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent as ReactMouseEvent } from "react";
import { allowNextHeroIntro, skipNextHeroIntro } from "@/lib/hero-intro-navigation";
import ActionButton from "./action-button";

const footerLink = [
    {
        image: "/ui/facebook-footer.svg",
        alt: "Facebook Icon",
        link: "https://www.facebook.com/profile.php?id=61590330488242"
    },
    {
        image: "/ui/instagram-footer.svg",
        alt: "Instagram Icon",
        link: "https://www.instagram.com/snappystrip08/"
    },
    {
        image: "/ui/tiktok-footer.svg",
        alt: "Tiktok Icon",
        link: "https://www.tiktok.com/@snappystrip08"
    },
]

const footerSections = [
    {
        id: "about",
        links: [
            {
                href: "/#aboutdesktop",
                targetId: "aboutdesktop",
                label: "About",
            },
            {
                href: "/team",
                label: "Meet the Team",
            },
            {
                href: "/privacy",
                label: "Privacy",
            },
            {
                href: "/terms",
                label: "Terms",
            },
        ],
    },
    {
        id: "modes",
        links: [
            {
                href: "/#createyourwaydesktop",
                targetId: "createyourwaydesktop",
                label: "Modes",
            },
            {
                href: "/collection",
                label: "View Collection",
            },
            {
                href: "/#gallerydesktop",
                targetId: "gallerydesktop",
                label: "Snappy’s Gallery",
            },
        ],
    },
    {
        id: "faqdesktop",
        links: [
            {
                href: "/#faqdesktop",
                targetId: "faqdesktop",
                label: "FAQs",
            },
        ],
    },
    {
        id: "contactsdesktop",
        links: [
            {
                href: "/#contactsdesktop",
                targetId: "contactsdesktop",
                label: "Contacts",
            },
        ],
    },
]

export default function DesktopFooter({ className }: { className: string }) {
    const pathname = usePathname();

    const handleLandingSectionClick = (
        event: ReactMouseEvent<HTMLAnchorElement>,
        targetId: string,
    ) => {
        if (!isPlainPrimaryClick(event)) return;

        if (pathname !== "/") {
            skipNextHeroIntro();
            return;
        }

        event.preventDefault();
        window.history.pushState(
            window.history.state,
            "",
            `${window.location.pathname}${window.location.search}#${targetId}`,
        );
        document.getElementById(targetId)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    return (
        <footer className={`w-full h-[calc(508/1440*var(--dw))] bg-[#fdfdf5] justify-start items-center flex flex-col relative overflow-hidden ${className} scroll-mt-[calc(80/1440*var(--dw))]`}>
            <Image
                src="/ui/about-desktop-ui.png"
                alt="about-desktop-ui"
                width={1440}
                height={1026}
                className="pointer-events-none w-full h-auto object-contain absolute"
            />
            <div className="relative mt-[calc(109/1440*var(--dw))] flex w-full items-center px-[calc(80/1440*var(--dw))]">
                <Link
                    href="/"
                    prefetch={false}
                    onClick={(e) => {
                        if (window.location.pathname !== "/") {
                            allowNextHeroIntro();
                            return;
                        }

                        e.preventDefault();
                        clearHomeHashFromUrl();
                        scrollToPageTop();
                    }}
                >
                    <Image
                        src="/ui/footer-logo-desktop.webp"
                        alt="Footer Logo"
                        width={500}
                        height={500}
                        className="h-auto w-[calc(223/1440*var(--dw))] object-contain"
                    />
                </Link>

                <div
                    className="absolute left-1/2 flex -translate-x-1/2 items-start justify-center gap-[calc(80/1440*var(--dw))] font-quicksand text-[calc(18/1440*var(--dw))] font-semibold text-[#4F4448]"
                >
                    {footerSections.map((section) => (
                        <div
                            key={section.id}
                            className="flex flex-col gap-[calc(8/1440*var(--dw))]"
                        >
                            {section.links.map((link) => (
                                link.targetId ? (
                                    <Link
                                        key={link.label}
                                        href={link.href}
                                        prefetch={false}
                                        onClick={(event) => handleLandingSectionClick(event, link.targetId)}
                                    >
                                        {link.label}
                                    </Link>
                                ) : (
                                    <Link key={link.label} href={link.href} prefetch={false}>
                                        {link.label}
                                    </Link>
                                )
                            ))}
                        </div>
                    ))}
                </div>

                <Link
                    href="/#contactsdesktop"
                    prefetch={false}
                    onClick={(event) => handleLandingSectionClick(event, "contactsdesktop")}
                >
                    <ActionButton
                        width="w-[calc(261/1440*var(--dw))]"
                        height="h-[calc(40/1440*var(--dw))]"
                        color="bg-[#3D568F]"
                        className="absolute right-[calc(80/1440*var(--dw))] top-1/2 -translate-y-1/2"
                    >
                        <h3 className="font-happy text-[calc(20/1440*var(--dw))] font-normal leading-8 text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                            Collaborate with us
                        </h3>
                    </ActionButton>
                </Link>

            </div>
            <div className="w-[calc(1280/1440*var(--dw))] mt-[calc(48/1440*var(--dw))] border-t border-slate-600/30" />
            <div className="flex flex-col gap-[calc(24/1440*var(--dw))] items-center justify-center">
                <h2 className="font-quicksand text-[#202124] text-[calc(16/1440*var(--dw))] mt-[calc(40/1440*var(--dw))] font-semibold">
                    Copyright © 2026 SnapStrip | All Rights Reserved.
                </h2>
                <div className="inline-flex justify-center items-center gap-[calc(8/1440*var(--dw))]">
                    {footerLink.map((contact) => (
                        <a
                            key={contact.alt}
                            href={contact.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-[calc(26/1440*var(--dw))] h-auto object-contain">
                            <Image
                                src={contact.image}
                                alt={contact.alt}
                                width={500}
                                height={500}
                                className="w-full h-auto object-contain"
                            />
                        </a>
                    ))}
                </div>
            </div>
        </footer>
    );
}

function isPlainPrimaryClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    return (
        event.button === 0
        && !event.metaKey
        && !event.ctrlKey
        && !event.shiftKey
        && !event.altKey
    );
}

function clearHomeHashFromUrl() {
    if (window.location.pathname !== "/" || !window.location.hash) return;

    window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
    );
}

function scrollToPageTop() {
    window.scrollTo({
        top: 0,
        left: 0,
        behavior: "smooth",
    });
}
