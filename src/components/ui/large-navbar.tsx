"use client";
import Image from "next/image"
import Link from "next/link";
import ActionButton from "./action-button";
import DefaultButton from "./default-button";
import NotLoggedInModal from "./not-logged-in-modal";
import {
    useEffect,
    useRef,
    useState,
    type MouseEvent as ReactMouseEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthUser } from "@/hooks/use-auth-user";
import { allowNextHeroIntro, skipNextHeroIntro } from "@/lib/hero-intro-navigation";

type NavbarLinkItem = {
    id: string;
    label: string;
    href: string;
    targetId?: string;
};

type NavbarItem =
    | {
        id: string;
        label: string;
        type: "dropdown";
        items: NavbarLinkItem[];
    }
    | {
        id: string;
        label: string;
        type: "link";
        href: string;
        targetId: string;
    };

const navbarItems: NavbarItem[] = [
    {
        id: "about-menu",
        label: "About",
        type: "dropdown",
        items: [
            {
                id: "about",
                label: "About",
                href: "/#aboutdesktop",
                targetId: "aboutdesktop",
            },
            {
                id: "meet-the-team",
                label: "Meet the Team",
                href: "/team",
            },
            {
                id: "privacy",
                label: "Privacy",
                href: "/privacy",
            },
            {
                id: "terms",
                label: "Terms",
                href: "/terms",
            },
        ],
    },
    {
        id: "modes-menu",
        label: "Modes",
        type: "dropdown",
        items: [
            {
                id: "modes",
                label: "Modes",
                href: "/#createyourwaydesktop",
                targetId: "createyourwaydesktop",
            },
            {
                id: "view-collection",
                label: "View Collection",
                href: "/collection",
            },
            {
                id: "snappys-gallery",
                label: "Snappy’s Gallery",
                href: "/#gallerydesktop",
                targetId: "gallerydesktop",
            },
        ],
    },
    {
        id: "faqs",
        label: "FAQs",
        type: "link",
        href: "/#faqdesktop",
        targetId: "faqdesktop",
    },
    {
        id: "contacts",
        label: "Contacts",
        type: "link",
        href: "/#contactsdesktop",
        targetId: "contactsdesktop",
    },
];

const HERO_INTRO_EVENT = "snapstrip:hero-intro-state";

export default function LargeNavbar() {
    const pathname = usePathname();
    const router = useRouter();
    const [isNavbarDisabled, setIsNavbarDisabled] = useState(() => pathname === "/");
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
    const [selectedNavbarItemId, setSelectedNavbarItemId] = useState<string | null>(
        getSelectedPageItemId(pathname),
    );
    const navigationRef = useRef<HTMLDivElement>(null);
    const accountRef = useRef<HTMLDivElement>(null);
    const { user, supabase } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const avatarUrl = getMetadataString(user?.user_metadata.avatar_url)
        || getMetadataString(user?.user_metadata.picture);
    const email = user?.email || getMetadataString(user?.user_metadata.email);
    const profileInitial = getProfileInitial(
        email || getMetadataString(user?.user_metadata.full_name),
    );

    const scrollToSection = (targetId: string) => {
        document.getElementById(targetId)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    const handleSectionLinkClick = (
        event: ReactMouseEvent<HTMLAnchorElement>,
        item: NavbarLinkItem,
    ) => {
        setOpenDropdownId(null);
        setSelectedNavbarItemId(item.id);

        if (!item.targetId) return;

        if (pathname !== "/") {
            if (isPlainPrimaryClick(event)) {
                skipNextHeroIntro();
            }
            return;
        }

        event.preventDefault();
        window.history.pushState(
            window.history.state,
            "",
            `${window.location.pathname}${window.location.search}#${item.targetId}`,
        );
        scrollToSection(item.targetId);
    };

    useEffect(() => {
        if (!openDropdownId && !isAccountDropdownOpen) return;

        const handleOutsidePointerDown = (event: PointerEvent) => {
            if (
                openDropdownId
                && event.target instanceof Node
                && !navigationRef.current?.contains(event.target)
            ) {
                setOpenDropdownId(null);
            }

            if (
                isAccountDropdownOpen
                && event.target instanceof Node
                && !accountRef.current?.contains(event.target)
            ) {
                setIsAccountDropdownOpen(false);
            }
        };
        const handleEscapeKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpenDropdownId(null);
                setIsAccountDropdownOpen(false);
            }
        };

        document.addEventListener("pointerdown", handleOutsidePointerDown);
        document.addEventListener("keydown", handleEscapeKey);

        return () => {
            document.removeEventListener("pointerdown", handleOutsidePointerDown);
            document.removeEventListener("keydown", handleEscapeKey);
        };
    }, [isAccountDropdownOpen, openDropdownId]);

    useEffect(() => {
        const syncHeroIntroState = () => {
            const isHomePath = window.location.pathname === "/";
            const heroIntroState = document.documentElement.dataset.heroIntroActive;
            const isHeroIntroActive = heroIntroState !== "false";

            setIsNavbarDisabled(isHomePath && isHeroIntroActive);
        };

        const handleHeroIntroStateChange = (event: Event) => {
            const customEvent = event as CustomEvent<{ isActive?: boolean }>;
            const isHomePath = window.location.pathname === "/";

            setIsNavbarDisabled(isHomePath && Boolean(customEvent.detail?.isActive));
        };

        syncHeroIntroState();
        window.addEventListener(HERO_INTRO_EVENT, handleHeroIntroStateChange as EventListener);

        return () => {
            window.removeEventListener(HERO_INTRO_EVENT, handleHeroIntroStateChange as EventListener);
        };
    }, [pathname]);

    useEffect(() => {
        if (isLoggedIn) {
            Promise.resolve().then(() => {
                setIsNotLoggedInModalOpen(false);
            });
        }
    }, [isLoggedIn]);

    useEffect(() => {
        if (!isLogoutModalOpen) return;

        const previousHtmlOverflow = document.documentElement.style.overflow;
        const previousBodyOverflow = document.body.style.overflow;

        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        return () => {
            document.documentElement.style.overflow = previousHtmlOverflow;
            document.body.style.overflow = previousBodyOverflow;
        };
    }, [isLogoutModalOpen]);

    useEffect(() => {
        if (
            pathname !== "/"
            || !window.matchMedia("(min-width: 1024px)").matches
        ) {
            return;
        }

        const targetId = getDesktopLandingSectionId(window.location.hash);

        if (!targetId) return;

        let scrollAnimationFrame = 0;
        const mountAnimationFrame = window.requestAnimationFrame(() => {
            scrollAnimationFrame = window.requestAnimationFrame(() => {
                scrollToSection(targetId);
            });
        });

        return () => {
            window.cancelAnimationFrame(mountAnimationFrame);
            window.cancelAnimationFrame(scrollAnimationFrame);
        };
    }, [pathname]);

    const handleAccountClick = () => {
        if (isLoggedIn) {
            setOpenDropdownId(null);
            setIsAccountDropdownOpen((isOpen) => !isOpen);
            return;
        }

        clearHomeHashFromUrl({ scrollToTop: true });
        setIsNotLoggedInModalOpen(true);
    };

    const handleLogoutClick = () => {
        setIsAccountDropdownOpen(false);
        setIsLogoutModalOpen(true);
    };

    const handleConfirmLogout = async () => {
        setIsLoggingOut(true);

        try {
            await fetch("/api/auth/sign-out", {
                method: "POST",
            });
            await supabase?.auth.signOut();
            setIsLogoutModalOpen(false);
            setIsAccountDropdownOpen(false);
            router.refresh();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <>
            <nav className={`w-full sticky top-0 z-50 h-[calc(89/834*100vw)] lg:h-[calc(72/1440*var(--dw))] px-[calc(24/834*100vw)] lg:px-[calc(24/1440*var(--dw))] py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] bg-stone-50 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.25)] flex justify-center items-center gap-[calc(320/834*100vw)] lg:gap-[calc(320/1440*var(--dw))] ${isNavbarDisabled ? "pointer-events-none" : ""}`}>
                <Link
                    className="pointer-events-auto absolute left-[calc(24/834*100vw)] transition-opacity lg:left-[calc(24/1440*var(--dw))]"
                    href="/"
                    prefetch={false}
                    onClick={(event) => {
                        if (!isPlainPrimaryClick(event)) {
                            return;
                        }

                        event.preventDefault();
                        allowNextHeroIntro();
                        window.history.replaceState(window.history.state, "", "/");
                        router.push("/");
                        window.requestAnimationFrame(scrollToPageTop);
                    }}
                >
                    <Image
                        src="/ui/navbar_logo.png"
                        alt="snappy-logo"
                        width={200}
                        height={200}
                        className="w-[calc(60/834*100vw)] lg:w-[calc(52/1440*var(--dw))] h-auto"
                    />
                </Link>
                <div
                    ref={navigationRef}
                    className={`flex gap-[calc(80/834*100vw)] lg:gap-[calc(80/1440*var(--dw))] justify-center items-center text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-quicksand text-[#4F4448] font-semibold transition-opacity ${isNavbarDisabled ? "opacity-70" : ""}`}
                >
                    {navbarItems.map((item) => {
                        if (item.type === "link") {
                            const linkItem: NavbarLinkItem = item;
                            const isSelected = selectedNavbarItemId === item.id;

                            return (
                                <Link
                                    key={item.id}
                                    href={item.href}
                                    prefetch={false}
                                    onClick={(event) => handleSectionLinkClick(event, linkItem)}
                                    aria-current={isSelected ? "page" : undefined}
                                    aria-disabled={isNavbarDisabled}
                                    tabIndex={isNavbarDisabled ? -1 : undefined}
                                    className={isSelected ? "text-[#3D3538]" : ""}
                                >
                                    {item.label}
                                </Link>
                            );
                        }

                        const isOpen = openDropdownId === item.id;

                        return (
                            <div key={item.id} className="relative">
                                <button
                                    type="button"
                                    aria-expanded={isOpen}
                                    aria-controls={`${item.id}-dropdown`}
                                    disabled={isNavbarDisabled}
                                    onClick={() => {
                                        setOpenDropdownId((currentId) => (
                                            currentId === item.id ? null : item.id
                                        ));
                                    }}
                                    className="inline-flex items-center gap-[calc(8/1440*var(--dw))] hover:text-[#3D3538]"
                                >
                                    <span>{item.label}</span>
                                    <svg
                                        viewBox="0 0 10 5"
                                        aria-hidden="true"
                                        className={`h-auto w-[calc(12/1440*var(--dw))] transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"}`}
                                    >
                                        <path d="M0 0L5 5L10 0H0Z" fill="#3D3538" />
                                    </svg>
                                </button>

                                {isOpen && (
                                    <div
                                        id={`${item.id}-dropdown`}
                                        role="menu"
                                        className="absolute top-[calc(36/1440*var(--dw))] z-[60] w-[calc(169/1440*var(--dw))] overflow-hidden rounded-[calc(8/1440*var(--dw))] bg-stone-50 outline outline-[calc(1/1440*var(--dw))] outline-[#3D3538]"
                                    >
                                        {item.items.map((dropdownItem) => {
                                            const isSelected = selectedNavbarItemId === dropdownItem.id
                                                || (
                                                    dropdownItem.id === "view-collection"
                                                    && pathname === "/collection"
                                                )
                                                || (
                                                    dropdownItem.id === "meet-the-team"
                                                    && pathname === "/team"
                                                )
                                                || (
                                                    dropdownItem.id === "privacy"
                                                    && pathname === "/privacy"
                                                )
                                                || (
                                                    dropdownItem.id === "terms"
                                                    && pathname === "/terms"
                                                );
                                            const itemClassName = `flex h-[calc(47/1440*var(--dw))] w-full items-center px-[calc(12/1440*var(--dw))] text-left font-quicksand text-[calc(18/1440*var(--dw))] font-semibold text-[#4F4448] transition-colors hover:bg-[#F2DDDC] hover:text-[#3D3538] focus-visible:bg-[#F2DDDC] focus-visible:text-[#3D3538] ${isSelected
                                                ? "bg-[#F2DDDC] text-[#3D3538]"
                                                : "bg-stone-50"
                                                }`;

                                            return dropdownItem.targetId ? (
                                                <Link
                                                    key={dropdownItem.id}
                                                    href={dropdownItem.href}
                                                    prefetch={false}
                                                    role="menuitem"
                                                    aria-current={isSelected ? "page" : undefined}
                                                    onClick={(event) => handleSectionLinkClick(event, dropdownItem)}
                                                    className={itemClassName}
                                                >
                                                    {dropdownItem.label}
                                                </Link>
                                            ) : (
                                                <Link
                                                    key={dropdownItem.id}
                                                    href={dropdownItem.href}
                                                    prefetch={false}
                                                    role="menuitem"
                                                    aria-current={isSelected ? "page" : undefined}
                                                    onClick={() => {
                                                        setOpenDropdownId(null);
                                                        setSelectedNavbarItemId(dropdownItem.id);
                                                    }}
                                                    className={itemClassName}
                                                >
                                                    {dropdownItem.label}
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                {isLoggedIn ? (
                    <div
                        ref={accountRef}
                        className="absolute right-[calc(24/1440*var(--dw))]"
                    >
                        <button
                            type="button"
                            onClick={handleAccountClick}
                            disabled={isNavbarDisabled}
                            aria-label="Open account menu"
                            aria-expanded={isAccountDropdownOpen}
                            aria-controls="desktop-account-dropdown"
                            className="flex h-[calc(47/1440*var(--dw))] w-[calc(166/1440*var(--dw))] min-w-0 items-center gap-[calc(8/1440*var(--dw))] rounded-[calc(8/1440*var(--dw))] border-[calc(1/1440*var(--dw))] border-[#3D3538] bg-stone-50 px-[calc(8/1440*var(--dw))] py-[calc(12/1440*var(--dw))] text-left"
                        >
                            {avatarUrl ? (
                                <img
                                    src={avatarUrl}
                                    alt="Profile picture"
                                    className="h-[calc(35/1440*var(--dw))] w-[calc(35/1440*var(--dw))] shrink-0 rounded-full object-cover"
                                />
                            ) : (
                                <span className="flex h-[calc(35/1440*var(--dw))] w-[calc(35/1440*var(--dw))] shrink-0 items-center justify-center rounded-full bg-[#F2AEBD] font-happy text-[calc(16/1440*var(--dw))] text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                    {profileInitial}
                                </span>
                            )}
                            <span className="min-w-0 flex-1 truncate font-quicksand text-[calc(16/1440*var(--dw))] font-semibold text-[#3D3538]">
                                {email}
                            </span>
                        </button>

                        {isAccountDropdownOpen && (
                            <div
                                id="desktop-account-dropdown"
                                className="absolute right-0 top-[calc(55/1440*var(--dw))] z-[60] flex h-[calc(116/1440*var(--dw))] w-[calc(257/1440*var(--dw))] items-center justify-center rounded-[calc(8/1440*var(--dw))] border-[calc(1/1440*var(--dw))] border-[#3D3538] bg-stone-50 shadow-[0px_calc(2/1440*var(--dw))_calc(8/1440*var(--dw))_rgba(0,0,0,0.18)]"
                            >
                                <button
                                    type="button"
                                    onClick={handleLogoutClick}
                                >
                                    <ActionButton
                                        width="w-[calc(225/1440*var(--dw))]"
                                        height="h-[calc(40/1440*var(--dw))]"
                                        color="bg-[#8F493D]"
                                        px="px-0"
                                        py="py-0"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,53,56,1.00)]"
                                    >
                                        <span className="font-happy text-[calc(16/1440*var(--dw))] font-normal text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                            Log out
                                        </span>
                                    </ActionButton>
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={handleAccountClick}
                        disabled={isNavbarDisabled}
                        className="absolute right-[calc(24/834*100vw)] lg:right-[calc(24/1440*var(--dw))]"
                    >
                        <ActionButton
                            width="w-[calc(114/834*100vw)] lg:w-[calc(114/1440*var(--dw))]"
                            height="h-[calc(40/834*100vw)] lg:h-[calc(40/1440*var(--dw))]"
                            color={isNavbarDisabled ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                        >
                            <h3 className="font-happy text-white text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-normal leading-8 [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                Login
                            </h3>
                        </ActionButton>
                    </button>
                )}
            </nav>
            {isNotLoggedInModalOpen && !isLoggedIn && (
                <NotLoggedInModal
                    mobileOnly={false}
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                    onAuthSuccess={() => setIsNotLoggedInModalOpen(false)}
                />
            )}
            {isLogoutModalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#3D3538]/45 px-[calc(26/412*100vw)] md:px-[calc(26/834*100vw)] lg:px-[calc(26/1440*var(--dw))]">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="desktop-logout-title"
                        aria-describedby="desktop-logout-message"
                        className="flex flex-col w-[calc(360/412*100vw)] md:w-[calc(600/834*100vw)] lg:w-[calc(600/1440*var(--dw))] h-auto rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-[#FDFDF5] p-[calc(24/412*100vw)] md:p-[calc(32/834*100vw)] lg:p-[calc(32/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)] sm:shadow-[0px_0px_8px_0px_rgba(0,0,0,0.50)] md:shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]"
                    >
                        <div className="flex flex-col items-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] text-center">
                            <Image
                                src="/ui/snappy-sad.webp"
                                alt="Log out"
                                width={500}
                                height={40}
                                className="w-[calc(93/412*100vw)] md:w-[calc(126/834*100vw)] lg:w-[calc(126/1440*var(--dw))]"
                            />
                            <div className="flex flex-col items-center gap-[calc(0/412*100vw)] md:gap-[calc(0/834*100vw)] lg:gap-[calc(0/1440*var(--dw))] text-center">
                                <h2
                                    id="desktop-logout-title"
                                    className="font-happy text-[calc(16/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(30/1440*var(--dw))] font-normal self-stretch text-[#8F493D]"
                                >
                                    Are you sure you want to Log out?
                                </h2>
                                <p
                                    id="desktop-logout-message"
                                    className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-semibold text-[#3D3538]"
                                >
                                    You’ll be signed out of your account. You can<br />log back in anytime.
                                </p>
                            </div>
                            <div className="flex justify-center w-[calc(296/412*100vw)] md:w-[calc(296/834*100vw)] lg:w-[calc(296/1440*var(--dw))] h-[calc(35/412*100vw)] md:h-[calc(59/834*100vw)] lg:h-[calc(60/1440*var(--dw))] gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] md:mt-[calc(20/834*100vw)] lg:mt-[calc(20/1440*var(--dw))]">
                                <button
                                    type="button"
                                    onClick={() => setIsLogoutModalOpen(false)}
                                    disabled={isLoggingOut}
                                >
                                    <div className="w-[calc(144/412*100vw)] md:w-[calc(257/834*100vw)] lg:w-[calc(263/1440*var(--dw))] h-full bg-[#FDFDF5] rounded-full flex items-center justify-center border sm:border-[calc(1.5/412*100vw)] md:border lg:border border-[#30292C]">
                                        <p className="text-[calc(14/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-[#334878]">
                                            Cancel
                                        </p>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmLogout}
                                    disabled={isLoggingOut}
                                >
                                    <DefaultButton
                                        width="w-[calc(144/412*100vw)] md:w-[calc(257/834*100vw)] lg:w-[calc(263/1440*var(--dw))]"
                                        height="h-full"
                                        bg="bg-[#8F493D]"
                                        outlineClassName="outline-none"
                                    >
                                        <p className="text-[calc(14/412*100vw)] md:text-[calc(24/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-quicksand font-bold leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-white">
                                            {isLoggingOut ? "Logging out" : "Log out"}
                                        </p>
                                    </DefaultButton>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

function clearHomeHashFromUrl({ scrollToTop = false } = {}) {
    if (window.location.pathname !== "/" || !window.location.hash) {
        return false;
    }

    window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
    );

    if (scrollToTop) {
        window.requestAnimationFrame(() => {
            window.scrollTo(0, 0);
        });
    }

    return true;
}

function scrollToPageTop() {
    window.scrollTo({
        top: 0,
        left: 0,
        behavior: "smooth",
    });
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

function getSelectedPageItemId(pathname: string) {
    if (pathname === "/team") return "meet-the-team";
    if (pathname === "/collection") return "view-collection";
    if (pathname === "/privacy") return "privacy";
    if (pathname === "/terms") return "terms";

    return null;
}

function getDesktopLandingSectionId(hash: string) {
    const sectionId = hash.startsWith("#") ? hash.slice(1) : hash;
    const desktopSectionIds = [
        "aboutdesktop",
        "createyourwaydesktop",
        "gallerydesktop",
        "faqdesktop",
        "contactsdesktop",
    ];

    return desktopSectionIds.includes(sectionId) ? sectionId : null;
}

function getMetadataString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function getProfileInitial(value: string) {
    return value.trim().charAt(0).toUpperCase() || "A";
}
