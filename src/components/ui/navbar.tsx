"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type MouseEvent as ReactMouseEvent,
} from "react";
import {
    ArrowLeft,
    Info,
    House,
    Mail,
    CircleQuestionMark,
    Book,
    ShieldCheck,
    FileText,
} from "lucide-react";
import ActionButton from "./action-button";
import NotLoggedInModal from "./not-logged-in-modal";
import { useAuthUser } from "@/hooks/use-auth-user";
import { allowNextHeroIntro, skipNextHeroIntro } from "@/lib/hero-intro-navigation";
import DefaultButton from "./default-button";

const homeSectionIds = ["about", "contacts", "faq"] as const;
const tabletNavbarSections = [
    { label: "About", sectionId: "about" },
    { label: "FAQs", sectionId: "faq" },
    { label: "Contacts", sectionId: "contacts" },
] as const;
const HOME_RETURN_TOP_STORAGE_KEY = "snapstrip:return-home-top";
const HERO_INTRO_EVENT = "snapstrip:hero-intro-state";

type HomeSectionId = typeof homeSectionIds[number];
type NavbarViewport = "mobile" | "tablet";

type NavbarProps = {
    className: string;
    viewport?: NavbarViewport;
};

export default function Navbar({ className, viewport = "mobile" }: NavbarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const isTablet = viewport === "tablet";
    const menuId = isTablet ? "tablet-menu" : "mobile-menu";
    const shouldRestoreScrollRef = useRef(true);
    const shouldReleaseScrollLockRef = useRef(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isNotLoggedInModalOpen, setIsNotLoggedInModalOpen] = useState(false);
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [pendingHomeSectionId, setPendingHomeSectionId] = useState<HomeSectionId | null>(null);
    const [activeHomeSectionId, setActiveHomeSectionId] = useState<HomeSectionId | null>(null);
    const [isNavbarDisabled, setIsNavbarDisabled] = useState(() => pathname === "/");
    const { user, supabase } = useAuthUser();
    const isLoggedIn = Boolean(user);
    const avatarUrl = getMetadataString(user?.user_metadata.avatar_url)
        || getMetadataString(user?.user_metadata.picture);
    const email = user?.email || getMetadataString(user?.user_metadata.email);
    const profileInitial = getProfileInitial(email || getMetadataString(user?.user_metadata.full_name));

    useEffect(() => {
        Promise.resolve().then(() => {
            setIsMenuOpen(false);
        });
    }, [pathname]);

    useEffect(() => {
        if (
            pathname !== "/"
            || window.location.hash
            || window.sessionStorage.getItem(HOME_RETURN_TOP_STORAGE_KEY) !== "1"
        ) {
            return;
        }

        window.sessionStorage.removeItem(HOME_RETURN_TOP_STORAGE_KEY);

        const scrollAnimationFrame = window.requestAnimationFrame(() => {
            window.scrollTo(0, 0);
        });

        return () => {
            window.cancelAnimationFrame(scrollAnimationFrame);
        };
    }, [pathname]);

    useEffect(() => {
        if (!isMenuOpen) return;

        shouldRestoreScrollRef.current = true;
        const scrollY = window.scrollY;
        const originalOverflow = document.body.style.overflow;
        const originalPosition = document.body.style.position;
        const originalTop = document.body.style.top;
        const originalWidth = document.body.style.width;

        document.body.style.overflow = "hidden";
        document.body.style.position = "fixed";
        document.body.style.top = `-${scrollY}px`;
        document.body.style.width = "100%";

        return () => {
            document.body.style.overflow = originalOverflow;
            document.body.style.position = originalPosition;
            document.body.style.top = originalTop;
            document.body.style.width = originalWidth;
            if (shouldRestoreScrollRef.current) {
                window.scrollTo(0, scrollY);
            }
            shouldRestoreScrollRef.current = true;
        };
    }, [isMenuOpen]);

    useEffect(() => {
        if (isMenuOpen || !shouldReleaseScrollLockRef.current) return;

        shouldReleaseScrollLockRef.current = false;
        releasePageScrollLock();

        const releaseTimers = [
            window.setTimeout(releasePageScrollLock, 300),
            window.setTimeout(releasePageScrollLock, 2800),
        ];

        return () => {
            releaseTimers.forEach((timer) => window.clearTimeout(timer));
        };
    }, [isMenuOpen]);

    useEffect(() => {
        if (isLoggedIn) {
            Promise.resolve().then(() => {
                setIsNotLoggedInModalOpen(false);
            });
        }
    }, [isLoggedIn]);

    useEffect(() => {
        const syncActiveHomeSection = () => {
            if (window.location.pathname !== "/") {
                setActiveHomeSectionId(null);
                return;
            }

            setActiveHomeSectionId(getHomeSectionIdFromHash(window.location.hash));
        };

        syncActiveHomeSection();
        window.addEventListener("hashchange", syncActiveHomeSection);

        return () => {
            window.removeEventListener("hashchange", syncActiveHomeSection);
        };
    }, [pathname]);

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
        const handleInternalLinkClick = (event: MouseEvent) => {
            if (
                event.defaultPrevented
                || event.button !== 0
                || event.metaKey
                || event.ctrlKey
                || event.shiftKey
                || event.altKey
            ) {
                return;
            }

            const target = event.target;

            if (!(target instanceof Element)) return;

            const anchor = target.closest("a[href]");

            if (!(anchor instanceof HTMLAnchorElement)) return;
            if (anchor.target && anchor.target !== "_self") return;
            if (anchor.hasAttribute("download")) return;

            const url = new URL(anchor.href);

            if (url.origin !== window.location.origin) return;
            if (url.pathname === "/" && getHomeSectionIdFromHash(url.hash)) return;

            const isHomeLink = url.pathname === "/" && !url.hash;
            const clearedHash = clearHomeHashFromUrl({ scrollToTop: isHomeLink });

            if (clearedHash) {
                shouldRestoreScrollRef.current = false;
            }

            if (clearedHash && !isHomeLink) {
                window.sessionStorage.setItem(HOME_RETURN_TOP_STORAGE_KEY, "1");
            }
        };

        document.addEventListener("click", handleInternalLinkClick, true);

        return () => {
            document.removeEventListener("click", handleInternalLinkClick, true);
        };
    }, []);

    useEffect(() => {
        if (isMenuOpen || pathname !== "/") return;
        if (!isNavbarViewportActive(isTablet)) return;

        const sectionId = pendingHomeSectionId ?? getHomeSectionIdFromHash(window.location.hash);

        if (!sectionId) return;

        if (pendingHomeSectionId) {
            Promise.resolve().then(() => {
                setPendingHomeSectionId(null);
            });
        }

        let scrollAnimationFrame = 0;
        const unlockAnimationFrame = window.requestAnimationFrame(() => {
            scrollAnimationFrame = window.requestAnimationFrame(() => {
                scrollToHomeSection(sectionId, isTablet);
            });
        });

        return () => {
            window.cancelAnimationFrame(unlockAnimationFrame);
            window.cancelAnimationFrame(scrollAnimationFrame);
        };
    }, [isMenuOpen, isTablet, pathname, pendingHomeSectionId]);

    const handleLoginClick = () => {
        clearHomeHashFromUrl({ scrollToTop: true });
        shouldRestoreScrollRef.current = false;
        setIsMenuOpen(false);
        setIsNotLoggedInModalOpen(true);
    };

    const handleLogoutClick = () => {
        clearHomeHashFromUrl({ scrollToTop: true });
        shouldRestoreScrollRef.current = false;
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
            setIsMenuOpen(false);
            router.refresh();
        } finally {
            setIsLoggingOut(false);
        }
    };

    const handleHomeSectionLinkClick = (
        event: ReactMouseEvent<HTMLAnchorElement>,
        sectionId: HomeSectionId,
    ) => {
        if (
            event.button !== 0
            || event.metaKey
            || event.ctrlKey
            || event.shiftKey
            || event.altKey
        ) {
            return;
        }

        setActiveHomeSectionId(sectionId);

        if (pathname !== "/") {
            skipNextHeroIntro();
            setPendingHomeSectionId(sectionId);
            shouldRestoreScrollRef.current = false;
            shouldReleaseScrollLockRef.current = isMenuOpen;
            setIsMenuOpen(false);
            return;
        }

        event.preventDefault();
        window.history.pushState(
            window.history.state,
            "",
            `${window.location.pathname}${window.location.search}#${sectionId}`,
        );

        if (!isMenuOpen) {
            setPendingHomeSectionId(null);
            scrollToHomeSection(sectionId, isTablet);
            return;
        }

        setPendingHomeSectionId(sectionId);
        shouldRestoreScrollRef.current = false;
        shouldReleaseScrollLockRef.current = true;
        setIsMenuOpen(false);
    };

    const isCollectionActive = pathname === "/collection";
    const navbarStyle = {
        "--navbar-unit": isTablet
            ? "calc(100vw / 834)"
            : "calc(100vw / 412)",
    } as CSSProperties;

    return (
        <div className="contents" style={navbarStyle}>
            <nav className={`sticky top-0 z-50 w-full items-center bg-stone-50 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.25)] ${isTablet
                ? "inline-flex h-[calc(89*var(--navbar-unit))] justify-center px-[calc(24*var(--navbar-unit))] py-[calc(12*var(--navbar-unit))]"
                : "flex h-[calc(80*var(--navbar-unit))] justify-end gap-[calc(320*var(--navbar-unit))] px-[calc(24*var(--navbar-unit))] py-[calc(12*var(--navbar-unit))]"
                } ${isNavbarDisabled ? "pointer-events-none" : ""} ${className}`}>
                <Link
                    className="pointer-events-auto absolute left-[calc(24*var(--navbar-unit))] transition-opacity"
                    href="/"
                    prefetch={false}
                    onClick={(event) => {
                        if (!isPlainPrimaryClick(event)) {
                            return;
                        }

                        event.preventDefault();
                        allowNextHeroIntro();
                        shouldRestoreScrollRef.current = false;
                        setIsMenuOpen(false);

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
                        preload
                        className={`${isTablet
                            ? "w-[calc(60*var(--navbar-unit))]"
                            : "w-[calc(48*var(--navbar-unit))]"
                            } h-auto`}
                    />
                </Link>
                {isTablet && (
                    <div className={`flex items-center justify-center gap-[calc(80*var(--navbar-unit))] font-quicksand text-[calc(18*var(--navbar-unit))] font-semibold text-[#4F4448] transition-opacity ${isNavbarDisabled ? "opacity-70" : ""}`}>
                        {tabletNavbarSections.map((section) => (
                            <Link
                                key={section.sectionId}
                                href={`/#${section.sectionId}`}
                                prefetch={false}
                                onClick={(event) => handleHomeSectionLinkClick(event, section.sectionId)}
                                aria-current={pathname === "/" && activeHomeSectionId === section.sectionId ? "page" : undefined}
                            >
                                {section.label}
                            </Link>
                        ))}
                    </div>
                )}
                <button
                    type="button"
                    aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                    aria-expanded={isMenuOpen}
                    aria-controls={menuId}
                    disabled={isNavbarDisabled}
                    onClick={() => setIsMenuOpen((current) => !current)}
                    className={`absolute right-[calc(24*var(--navbar-unit))] flex flex-col justify-between ${isTablet
                        ? "w-[calc(28*var(--navbar-unit))] gap-[calc(5*var(--navbar-unit))]"
                        : "w-[calc(24*var(--navbar-unit))] gap-[calc(4*var(--navbar-unit))]"
                        } ${isNavbarDisabled ? "cursor-default opacity-70" : ""}`}
                >
                    <div className="h-[3px] sm:h-[calc(3*var(--navbar-unit))] w-full bg-[#3D568F]" />
                    <div className="h-[3px] sm:h-[calc(3*var(--navbar-unit))] w-full bg-[#3D568F]" />
                    <div className="h-[3px] sm:h-[calc(3*var(--navbar-unit))] w-full bg-[#3D568F]" />
                </button>
            </nav>
            <button
                type="button"
                aria-label="Close menu"
                onClick={() => setIsMenuOpen(false)}
                className={`fixed inset-0 z-[55] bg-black/40 transition-opacity duration-300 ${isMenuOpen
                    ? "visible opacity-100"
                    : "invisible opacity-0"
                    }`}
            />

            <aside
                id={menuId}
                className={`fixed right-0 top-0 z-[60] flex h-dvh max-h-dvh flex-col items-center overflow-hidden bg-[#FDFDF5] shadow-[-4px_0px_12px_rgba(0,0,0,0.2)] transition-transform duration-300 ease-in-out ${isTablet
                    ? "w-[calc(388*var(--navbar-unit))]"
                    : "w-[calc(306*var(--navbar-unit))]"
                    } ${isMenuOpen ? "translate-x-0" : "translate-x-full"
                    }`}
            >
                <div className={`sticky top-0 z-50 flex w-full shrink-0 items-center justify-start p-[calc(28*var(--navbar-unit))] shadow-[0px_2px_8px_0px_rgba(0,0,0,0.25)] ${isTablet
                    ? "h-[calc(89*var(--navbar-unit))]"
                    : "h-[calc(80*var(--navbar-unit))]"
                    }`}>
                    <button
                        type="button"
                        aria-label="Close menu"
                        onClick={() => setIsMenuOpen(false)}
                        className={`duration-300 ${isMenuOpen
                            ? "visible opacity-100"
                            : "invisible opacity-0"
                            }`}
                    >
                        <ArrowLeft
                            strokeWidth="3"
                            className="w-[calc(24*var(--navbar-unit))] h-auto"
                            stroke="#3D568F"
                        />
                    </button>
                </div>
                <div className={`box-border flex min-h-0 flex-1 flex-col items-center gap-[calc(20*var(--navbar-unit))] overflow-y-auto overscroll-contain px-[calc(6*var(--navbar-unit))] pb-[calc(32*var(--navbar-unit))] ${isTablet
                    ? "w-[calc(356*var(--navbar-unit))]"
                    : "w-[calc(279*var(--navbar-unit))]"
                    }`}>
                    <div className="w-full flex flex-col gap-[calc(12*var(--navbar-unit))] justify-center items-center mt-[calc(20*var(--navbar-unit))]">
                        {isLoggedIn ? (
                            <div className="w-full h-[calc(60*var(--navbar-unit))] bg-[#FDFDF5] flex justify-start items-center gap-[calc(10*var(--navbar-unit))] overflow-hidden">
                                {avatarUrl ? (
                                    <div className="flex h-[calc(50*var(--navbar-unit))] w-[calc(50*var(--navbar-unit))] shrink-0 items-center justify-center rounded-full bg-[#3D3538]">
                                        <img
                                            src={avatarUrl}
                                            alt="Google profile picture"
                                            className="block h-[calc(48*var(--navbar-unit))] w-[calc(48*var(--navbar-unit))] rounded-full object-cover"
                                        />
                                    </div>
                                ) : (
                                    <div className="flex h-[calc(36*var(--navbar-unit))] w-[calc(36*var(--navbar-unit))] shrink-0 items-center justify-center rounded-full bg-[#F2AEBD]">
                                        <span className="font-happy text-[calc(16*var(--navbar-unit))] font-normal text-white [-webkit-text-stroke:calc(1*var(--navbar-unit))_#4F4448]">
                                            {profileInitial}
                                        </span>
                                    </div>
                                )}
                                <div className="flex min-w-0 flex-col items-start justify-center">
                                    <p className={`w-full truncate text-start font-quicksand font-bold tracking-tight text-[#3D3538] ${isTablet
                                        ? "text-[calc(18*var(--navbar-unit))] leading-[calc(20*var(--navbar-unit))]"
                                        : "text-[calc(12*var(--navbar-unit))] leading-[calc(16*var(--navbar-unit))]"
                                        }`}>
                                        {email}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={handleLoginClick}
                                    className="w-full"
                                >
                                    <ActionButton
                                        width="w-full"
                                        height="h-[calc(40*var(--navbar-unit))]"
                                        color="bg-[#3D568F]"
                                        shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                    >
                                        <h3 className="font-happy text-white text-[calc(16*var(--navbar-unit))] font-normal leading-8 [-webkit-text-stroke:calc(1*var(--navbar-unit))_#4F4448]">
                                            Log in
                                        </h3>
                                    </ActionButton>
                                </button>
                                <div className="w-full h-[calc(60*var(--navbar-unit))] bg-[#FDFDF5] outline sm:outline-[calc(1.5*var(--navbar-unit))] outline-[#939399] rounded-[calc(8*var(--navbar-unit))] flex p-[calc(12*var(--navbar-unit))] justify-start items-center gap-[calc(8*var(--navbar-unit))]">
                                    <Info
                                        strokeWidth={2}
                                        className="w-[calc(18*var(--navbar-unit))] h-auto text-[#939399]"
                                    />
                                    <h2 className="text-[#939399] font-quicksand font-bold text-[calc(12*var(--navbar-unit))] leading-[calc(16*var(--navbar-unit))] tracking-tight text-start">
                                        Log in to keep track of your strip<br />collection across all devices.
                                    </h2>
                                </div>
                            </>
                        )}
                    </div>
                    <div className="h-px sm:h-[2px] w-full shrink-0 bg-[#D5D3D3]" />
                    <div className="w-full flex flex-col gap-[calc(12*var(--navbar-unit))] justify-start items-center">
                        <Link
                            href="/#about"
                            prefetch={false}
                            onClick={(event) => handleHomeSectionLinkClick(event, "about")}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/" && activeHomeSectionId === "about" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/" && activeHomeSectionId === "about")}>
                                <House
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    About
                                </h2>
                            </div>
                        </Link>
                        <Link
                            href="/team"
                            prefetch={false}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/team" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/team")}>
                                <Info
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    Meet the Team
                                </h2>
                            </div>
                        </Link>
                        <Link
                            href="/privacy"
                            prefetch={false}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/privacy" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/privacy")}>
                                <ShieldCheck
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    Privacy
                                </h2>
                            </div>
                        </Link>
                        <Link
                            href="/terms"
                            prefetch={false}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/terms" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/terms")}>
                                <FileText
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    Terms
                                </h2>
                            </div>
                        </Link>
                        <Link
                            href="/#contacts"
                            prefetch={false}
                            onClick={(event) => handleHomeSectionLinkClick(event, "contacts")}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/" && activeHomeSectionId === "contacts" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/" && activeHomeSectionId === "contacts")}>
                                <Mail
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    Contacts
                                </h2>
                            </div>
                        </Link>
                        <Link
                            href="/#faq"
                            prefetch={false}
                            onClick={(event) => handleHomeSectionLinkClick(event, "faq")}
                            className="w-full flex justify-start items-center"
                            aria-current={pathname === "/" && activeHomeSectionId === "faq" ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(pathname === "/" && activeHomeSectionId === "faq")}>
                                <CircleQuestionMark
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    FAQs
                                </h2>
                            </div>
                        </Link>
                    </div>
                    <div className="h-px sm:h-[2px] w-full shrink-0 bg-[#D5D3D3]" />
                    <div className="w-full flex flex-col gap-[calc(12*var(--navbar-unit))] justify-start items-center">
                        <Link
                            href="/collection"
                            prefetch={false}
                            className="w-full flex justify-start items-center"
                            aria-current={isCollectionActive ? "page" : undefined}
                        >
                            <div className={getDrawerItemClassName(isCollectionActive)}>
                                <Book
                                    strokeWidth={3}
                                    className="w-[calc(16*var(--navbar-unit))] h-auto text-[#3D3538]"
                                />
                                <h2 className={getDrawerItemTextClassName(isTablet)}>
                                    Strip Collection
                                </h2>
                            </div>
                        </Link>
                    </div>
                    {isLoggedIn && (
                        <div className="mt-auto mb-[calc(20*var(--navbar-unit))]">
                            <button
                                type="button"
                                onClick={handleLogoutClick}
                            >
                                <ActionButton
                                    width={isTablet
                                        ? "w-[calc(282*var(--navbar-unit))]"
                                        : "w-[calc(211*var(--navbar-unit))]"
                                    }
                                    height="h-[calc(40*var(--navbar-unit))]"
                                    color="bg-[#8F493D]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,53,56,1.00),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,53,56,1.00),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,53,56,1.00),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <h3 className="font-happy text-white text-[calc(16*var(--navbar-unit))] font-normal leading-8 [-webkit-text-stroke:calc(1*var(--navbar-unit))_#4F4448]">
                                        Log out
                                    </h3>
                                </ActionButton>
                            </button>
                        </div>
                    )}
                </div>

            </aside>
            {isNotLoggedInModalOpen && !isLoggedIn && (
                <NotLoggedInModal
                    mobileOnly={!isTablet}
                    onClose={() => setIsNotLoggedInModalOpen(false)}
                    onAuthSuccess={() => setIsNotLoggedInModalOpen(false)}
                />
            )}
            {isLogoutModalOpen && (
                <div className={`fixed inset-0 z-[70] flex items-center justify-center bg-[#3D3538]/45 px-[calc(26*var(--navbar-unit))] ${isTablet ? "" : "md:hidden"}`}>
                    <div className="flex flex-col w-[calc(360*var(--navbar-unit))] h-auto rounded-[calc(8*var(--navbar-unit))] bg-[#FDFDF5] p-[calc(24*var(--navbar-unit))] border-1 border-[#3D3538] shadow-[0px_0px_4px_0px_rgba(0,0,0,0.50)]">
                        <div className="flex flex-col items-center gap-[calc(12*var(--navbar-unit))] text-center">
                            <Image
                                src="/ui/snappy-sad.webp"
                                alt="Delete"
                                width={500}
                                height={40}
                                className="w-[calc(93*var(--navbar-unit))]"
                            />
                            <div className="flex flex-col items-center gap-[calc(0*var(--navbar-unit))] text-center">
                                <h2 className="font-happy text-[calc(16*var(--navbar-unit))] font-normal self-stretch text-[#8F493D]">
                                    Are you sure you want to Log out?
                                </h2>
                                <p className="font-quicksand text-[calc(14*var(--navbar-unit))] font-semibold text-[#3D3538]">
                                    Youâ€™ll be signed out of your account. You can<br />log back in anytime.
                                </p>
                            </div>
                            <div className="flex w-[calc(296*var(--navbar-unit))] h-[calc(35*var(--navbar-unit))] gap-[calc(12*var(--navbar-unit))]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsLogoutModalOpen(false);
                                    }}
                                    className=""
                                >
                                    <div className="w-[calc(144*var(--navbar-unit))] h-full bg-[#FDFDF5] rounded-full flex items-center justify-center border-1 border-[#30292C]">

                                        <p className="text-[calc(14*var(--navbar-unit))] font-quicksand font-bold leading-[calc(16*var(--navbar-unit))] tracking-tight text-[#334878]">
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
                                        width="w-[calc(144*var(--navbar-unit))]"
                                        height="h-full"
                                        bg="bg-[#8F493D]"
                                        outlineClassName="outline-none"
                                    >
                                        <p className="text-[calc(14*var(--navbar-unit))] font-quicksand font-bold leading-[calc(16*var(--navbar-unit))] tracking-tight text-white">
                                            {isLoggingOut ? "Logging out" : "Log out"}
                                        </p>
                                    </DefaultButton>
                                </button>

                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function getMetadataString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function getProfileInitial(value: string) {
    return value.trim().charAt(0).toUpperCase() || "A";
}

function getHomeSectionIdFromHash(hash: string) {
    const sectionId = hash.startsWith("#") ? hash.slice(1) : hash;

    return isHomeSectionId(sectionId) ? sectionId : null;
}

function clearHomeHashFromUrl({ scrollToTop = false } = {}) {
    if (window.location.pathname !== "/" || !getHomeSectionIdFromHash(window.location.hash)) {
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

function releasePageScrollLock() {
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
}

function isHomeSectionId(value: string): value is HomeSectionId {
    return homeSectionIds.some((sectionId) => sectionId === value);
}

function scrollToHomeSection(sectionId: HomeSectionId, isTablet = false) {
    const tabletSectionIds: Record<HomeSectionId, string> = {
        about: "abouttab",
        contacts: "contactstab",
        faq: "faqtab",
    };
    const targetId = isTablet ? tabletSectionIds[sectionId] : sectionId;

    document.getElementById(targetId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
    });
}

function isNavbarViewportActive(isTablet: boolean) {
    return window.matchMedia(
        isTablet
            ? "(min-width: 768px) and (max-width: 1023.98px)"
            : "(max-width: 767.98px)",
    ).matches;
}

function getDrawerItemClassName(isActive: boolean) {
    return `w-full flex items-center gap-[calc(10*var(--navbar-unit))] p-[calc(12*var(--navbar-unit))] rounded-r-[calc(12*var(--navbar-unit))] transition-colors ${isActive
        ? "bg-[#F9F2ED]"
        : "bg-transparent hover:bg-[#F9F2ED] active:bg-[#F9F2ED]"
        }`;
}

function getDrawerItemTextClassName(isTablet: boolean) {
    return `text-start font-quicksand font-bold tracking-tight text-[#3D3538] ${isTablet
        ? "text-[calc(18*var(--navbar-unit))] leading-[calc(20*var(--navbar-unit))]"
        : "text-[calc(14*var(--navbar-unit))] leading-[calc(16*var(--navbar-unit))]"
        }`;
}
