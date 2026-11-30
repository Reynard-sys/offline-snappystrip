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

const footerSection = [
    {
        href: "/#about",
        id: "about",
        label: "About",
    },
    {
        href: "/#faq",
        id: "faq",
        label: "FAQs",
    },
    {
        href: "/#contacts",
        id: "contacts",
        label: "Contacts",
    },
] as const;

export default function Footer({ className }: { className: string }) {
    const pathname = usePathname();

    const handleLandingSectionClick = (
        event: ReactMouseEvent<HTMLAnchorElement>,
        sectionId: FooterSectionId,
    ) => {
        if (!isPlainPrimaryClick(event)) return;

        if (pathname !== "/") {
            skipNextHeroIntro();
            return;
        }

        event.preventDefault();
        const targetId = getResponsiveFooterTargetId(sectionId);

        window.history.pushState(
            window.history.state,
            "",
            `${window.location.pathname}${window.location.search}#${sectionId}`,
        );
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        document.getElementById(targetId)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    return (
        <footer className={`w-full h-[calc(476/412*100vw)] md:h-[calc(714/834*100vw)] bg-[#fdfdf5] justify-start items-center flex flex-col relative overflow-hidden ${className} scroll-mt-[calc(80/412*100vw)]`}>

            <Image
                src="/ui/about-ui.png"
                alt="Curtain Design"
                width={500}
                height={500}
                className="pointer-events-none w-[calc(480/412*100vw)] h-auto object-contain absolute top-0" />
            <div className="mt-[calc(52/412*100vw)] md:mt-[calc(108/834*100vw)] flex flex-col items-center gap-[calc(24/412*100vw)] md:gap-[calc(40/834*100vw)]">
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
                        src="/ui/footer-logo.webp"
                        alt="Curtain Design"
                        width={500}
                        height={500}
                        className="w-[calc(182/412*100vw)] md:w-[calc(223/834*100vw)] h-auto object-contain" />
                </Link>

                <nav className="flex flex-col items-center justify-center gap-[calc(16/412*100vw)] md:gap-[calc(24/834*100vw)] mt-0 text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] font-semibold text[#4F4448] font-quicksand">

                    {footerSection.map((section) => (
                        <Link
                            key={section.id}
                            href={section.href}
                            prefetch={false}
                            onClick={(event) => handleLandingSectionClick(event, section.id)}
                        >
                            {section.label}
                        </Link>
                    ))}

                </nav>

                <Link
                    href="/#contacts"
                    prefetch={false}
                    onClick={(event) => handleLandingSectionClick(event, "contacts")}
                >
                    <ActionButton
                        width="w-[calc(220/412*100vw)] md:w-[calc(282/834*100vw)]"
                        height="h-[calc(40/412*100vw)] md:h-[calc(60/834*100vw)]"
                        color="bg-[#3D568F]"
                        px="px-[calc(24/412*100vw)] md:px-[calc(24/834*100vw)]"
                    >
                        <h3 className="font-happy text-white text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] font-normal leading-8 [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                            Collaborate with us
                        </h3>
                    </ActionButton>
                </Link>
                <div className="w-[calc(352/412*100vw)] md:w-[calc(834/834*100vw)] border-t border-slate-600/30" />

                <h2 className="text-neutral-800 text-[calc(12/412*100vw)] md:text-[calc(16/834*100vw)] font-medium font-quicksand">
                    Copyright © 2026 SnapStrip | All Rights Reserved.
                </h2>

                <div className="inline-flex justify-center items-center gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] -translate-y-[calc(12/412*100vw)] md:translate-y-[calc(-16/834*100vw)]">
                    {footerLink.map((contact) => (
                        <a
                            key={contact.alt}
                            href={contact.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-[calc(16/412*100vw)] md:w-[calc(25/834*100vw)] h-auto object-contain">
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

type FooterSectionId = typeof footerSection[number]["id"];

function getResponsiveFooterTargetId(sectionId: FooterSectionId) {
    if (!window.matchMedia("(min-width: 768px) and (max-width: 1023.98px)").matches) {
        return sectionId;
    }

    const tabletSectionIds: Record<FooterSectionId, string> = {
        about: "abouttab",
        faq: "faqtab",
        contacts: "contactstab",
    };

    return tabletSectionIds[sectionId];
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
