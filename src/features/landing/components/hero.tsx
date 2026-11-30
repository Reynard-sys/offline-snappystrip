"use client";

import Image from "next/image";
import { useState, useEffect, useLayoutEffect } from "react";
import ActionButton from "@/components/ui/action-button";
import { curtainStripes } from "../data";
import Link from "next/link";
import {
    consumeHeroIntroSkipRequest,
    shouldSkipHeroIntro,
} from "@/lib/hero-intro-navigation";

const HERO_INTRO_EVENT = "snapstrip:hero-intro-state";

type HeroIntroScrollWindow = Window & typeof globalThis & {
    __snapstripHeroIntroPreventScroll?: (event: Event) => void;
};

export default function Hero() {
    const [isIntroDone, setIsIntroDone] = useState(false);

    useLayoutEffect(() => {
        if (shouldSkipHeroIntro()) {
            document.documentElement.dataset.heroIntroSkipped = "true";
        }
    }, []);

    useEffect(() => {
        const isSkipped = document.documentElement.dataset.heroIntroSkipped === "true";
        const isActive = !isIntroDone && !isSkipped;

        document.documentElement.dataset.heroIntroActive = String(isActive);
        window.dispatchEvent(
            new CustomEvent(HERO_INTRO_EVENT, {
                detail: { isActive },
            }),
        );

        if (!isActive) {
            releaseHeroIntroScrollGuards();
        }

        if (isSkipped) {
            consumeHeroIntroSkipRequest();
        }

        return () => {
            delete document.documentElement.dataset.heroIntroActive;
            releaseHeroIntroScrollGuards();
            window.dispatchEvent(
                new CustomEvent(HERO_INTRO_EVENT, {
                    detail: { isActive: false },
                }),
            );
        };
    }, [isIntroDone]);

    useLayoutEffect(() => {
        const isSkipped = document.documentElement.dataset.heroIntroSkipped === "true";

        if (!isIntroDone && !isSkipped) {
            document.documentElement.style.overflow = "hidden";
            document.body.style.overflow = "hidden";
        } else {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        }

        return () => {
            document.documentElement.style.overflow = "";
            document.body.style.overflow = "";
        };
    }, [isIntroDone]);

    useEffect(() => {
        return () => {
            delete document.documentElement.dataset.heroIntroSkipped;
        };
    }, []);

    useEffect(() => {
        if (isIntroDone) return;

        const isSkipped = document.documentElement.dataset.heroIntroSkipped === "true";
        if (isSkipped) return;

        const timer = setTimeout(() => {
            setIsIntroDone(true);
        }, 3100);

        return () => clearTimeout(timer);
    }, [isIntroDone]);

    useEffect(() => {
        const assets = [
            "/ui/hero-snappy.png",
            "/ui/hero-title.webp",
            "/ui/snappy-landing-hand.png"
        ];

        assets.forEach((src) => {
            const img = new window.Image();
            img.src = src;
        });
    }, []);

    return (
        <>
            {/* Mobile Hero */}
            <section
                id="home"
                className="block md:hidden relative flex h-[calc(900/412*100vw)] overflow-hidden items-center justify-center w-full scroll-mt-[calc(80/412*100vw)]"
            >
                <div
                    className="absolute top-0 -right-[calc(68/412*100vw)] bottom-0 z-1 border-l-[calc(2/412*100vw)] border-[#bcaab0]"
                    style={
                        {
                            "--pink-stripe-width": "calc(34/412*100vw)",
                            "--pink-stripe-gap": "calc(14/412*100vw)",
                            width: "calc(216 / 412 * 100vw)",
                            backgroundColor: "#fbe6ee",
                            backgroundImage:
                                "linear-gradient(to right, #f6d2dc 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                            backgroundSize:
                                "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                            backgroundRepeat: "repeat",
                            backgroundPosition: "calc(var(--pink-stripe-width)) top",
                        } as React.CSSProperties
                    }
                />

                <Image
                    src="/ui/hero-title.webp"
                    alt="SnapStrip Hero Title"
                    width={1433}
                    height={390}
                    sizes="78vw"
                    className="w-[calc(320/412*100vw)] h-auto object-contain absolute top-[calc(64/412*100vw)] z-2" />
                <Image
                    src="/ui/hero-snappy.png"
                    alt="Snappy Hero Mascot"
                    width={1256}
                    height={1580}
                    sizes="162vw"
                    loading="eager"
                    fetchPriority="high"
                    className="absolute w-[calc(668/412*100vw)] max-w-none h-auto object-contain top-[calc(148/412*100vw)] -right-[calc(48/412*100vw)] z-2" />

                <Link href="/options" className="absolute bottom-[calc(160/412*100vw)] z-2">
                    <ActionButton
                        width="w-[calc(260/412*100vw)]"
                        height="h-[calc(60/412*100vw)]"
                        color="bg-[#3D568F]"
                        shadow="shadow-[4px_4px_0px_0px_#43588d,0px_4px_10px_0px_#000000,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_#43588d,0px_4px_10px_0px_#000000,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]">
                        <h3
                            className="text-[calc(24/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">
                            Get Started
                        </h3>
                    </ActionButton>
                </Link>

                <div
                    data-hero-intro-curtain
                    className={`absolute left-0 right-0 top-0 bottom-0 z-10 [--curtain-initial-x:calc(100/412*100vw)] [--curtain-stage-scale:calc(100vw/412)] [--curtain-start-x:calc((100vw-412px)*1.3157894737)] sm:[--curtain-start-x:300px] md:[--curtain-start-x:0px] [--curtain-end-x:calc(-432px-var(--curtain-start-x))] translate-x-[var(--curtain-start-x)] ${isIntroDone ? "pointer-events-none" : ""}`}
                >
                    <div
                        className="absolute inset-0 animate-[curtain-slide_3s_ease-in-out_forwards]"
                        onAnimationEnd={() => setIsIntroDone(true)}
                    >
                        <div
                            className="absolute inset-0 origin-top-left"
                            style={{
                                scale: "var(--curtain-stage-scale)",
                            }}
                        >
                            {curtainStripes.map((stripe, index) => (
                                <div
                                    key={index}
                                    className={`absolute left-0 top-0 h-full w-24 ${stripe}`}>
                                </div>
                            ))}
                            <Image
                                src="/ui/snappy-landing-hand.png"
                                alt="snappy-hand"
                                width={500}
                                height={500}
                                className="w-[calc(168/412*100vw)] h-auto object-cover z-20 absolute left-0 bottom-[var(--curtain-hand-bottom)] translate-x-[var(--curtain-hand-x)] sm:translate-x-65 rotate-1"
                                style={{
                                    "--curtain-hand-x": "calc(326px - (100vw - 412px) * 0.2894736842)",
                                    "--curtain-hand-bottom": "clamp(calc(144 / 412 * 100vw), calc(144px + (100vw - 412px) * 0.3333333333), 220px)",
                                } as React.CSSProperties}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Tablet Hero */}
            <section
                id="hometab"
                className="hidden md:flex lg:hidden relative h-[calc(1100/834*100vw)] overflow-hidden items-center justify-center w-full scroll-mt-[calc(92/834*100vw)]"
            >
                <div
                    className="absolute top-0 -right-[calc(92/834*100vw)] bottom-0 z-1 border-l-[calc(5/834*100vw)] border-[#bcaab0]"
                    style={
                        {
                            "--pink-stripe-width": "calc(55/834*100vw)",
                            "--pink-stripe-gap": "calc(26/834*100vw)",
                            width: "calc(216 / 834 * 100vw)",
                            backgroundColor: "#fbe6ee",
                            backgroundImage:
                                "linear-gradient(to right, #f6d2dc 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                            backgroundSize:
                                "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                            backgroundRepeat: "repeat",
                            backgroundPosition: "calc(var(--pink-stripe-width)) top",
                        } as React.CSSProperties
                    }
                />
                <Image
                    src="/ui/hero-snappy.png"
                    alt="Snappy-hero"
                    width={1920}
                    height={1080}
                    className="absolute top-[calc(254/834*100vw)] right-[calc(76/834*100vw)]"
                />
                <Image
                    src="/ui/hero-title.webp"
                    alt="Snapstrip title"
                    width={1433}
                    height={390}
                    sizes="64vw"
                    className="w-[calc(532/834*100vw)] absolute z-2 top-[calc(94/834*100vw)]"
                />
                <Link href="/options" className="absolute bottom-[calc(96/834*100vw)] z-2">
                    <ActionButton
                        width="w-[calc(260/834*100vw)]"
                        height="h-[calc(74/834*100vw)]"
                        color="bg-[#3D568F]"
                        shadow="shadow-[4px_4px_0px_0px_#43588d,0px_4px_10px_0px_#000000,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                    >
                        <h3
                            className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                            Get Started
                        </h3>
                    </ActionButton>
                </Link>

                <div
                    data-hero-intro-curtain
                    className={`absolute left-0 right-0 top-0 bottom-0 z-10 [--curtain-initial-x:calc(420/834*100vw)] [--curtain-stage-scale:calc(100vw/834)] [--curtain-start-x:calc((100vw-834px)*1.5789473684)] lg:[--curtain-start-x:300px] [--curtain-end-x:calc(-300px-var(--curtain-start-x))] translate-x-[var(--curtain-start-x)] ${isIntroDone ? "pointer-events-none" : ""}`}
                >
                    <div
                        className="absolute inset-0 animate-[curtain-slide_3s_ease-in-out_forwards]"
                        onAnimationEnd={() => setIsIntroDone(true)}
                    >
                        <div
                            className="absolute inset-0 origin-top-left"
                            style={{
                                scale: "var(--curtain-stage-scale)",
                            }}
                        >
                            {curtainStripes.map((stripe, index) => (
                                <div
                                    key={index}
                                    className={`absolute left-0 top-0 h-full w-24 ${stripe}`}>
                                </div>
                            ))}
                            <Image
                                src="/ui/snappy-landing-hand.png"
                                alt="snappy-hand"
                                width={500}
                                height={500}
                                className="w-[calc(168/834*100vw)] h-auto object-cover z-20 absolute left-0 bottom-32 translate-x-80 rotate-1"
                                style={{
                                    "--curtain-hand-x": "calc(326px - (100vw - 834px) * 0.2894736842)",
                                    "--curtain-hand-bottom": "clamp(calc(144 / 834 * 100vw), calc(144px + (100vw - 834px) * 0.3333333333), 220px)",
                                } as React.CSSProperties}
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Desktop Hero */}
            <section
                id="homedesktop"
                className="hidden lg:flex relative h-[calc(935/1440*var(--dw))] overflow-hidden items-center justify-center w-full scroll-mt-[calc(92/1440*var(--dw))]"
            >
                <div
                    className="absolute top-0 right-[calc(-8/1440*var(--dw))] bottom-0 z-1 border-l-[calc(5/1440*var(--dw))] border-[#bcaab0]"
                    style={
                        {
                            "--pink-stripe-width": "calc(55/1440*var(--dw))",
                            "--pink-stripe-gap": "calc(26/1440*var(--dw))",
                            width: "calc(358/1440*var(--dw))",
                            backgroundColor: "#fbe6ee",
                            backgroundImage:
                                "linear-gradient(to right, #f6d2dc 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                            backgroundSize:
                                "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                            backgroundRepeat: "repeat",
                            backgroundPosition: "calc(var(--pink-stripe-width)) top",
                        } as React.CSSProperties
                    }
                />
                <Image
                    src="/ui/hero-snappy.png"
                    alt="Snappy-hero"
                    width={1256}
                    height={1580}
                    sizes="52vw"
                    draggable={false}
                    className="w-[calc(742/1440*var(--dw))] absolute top-[calc(240/1440*var(--dw))] left-[calc(200/1440*var(--dw))]"
                />
                <Image
                    src="/ui/hero-title.webp"
                    alt="Snapstrip title"
                    width={1433}
                    height={390}
                    sizes="37vw"
                    draggable={false}
                    className="w-[calc(532/1440*var(--dw))] absolute z-2 top-[calc(116/1440*var(--dw))]"
                />
                <Link href="/options" className="absolute bottom-[calc(76/1440*var(--dw))] z-2">
                    <ActionButton
                        width="w-[calc(260/1440*var(--dw))]"
                        height="h-[calc(74/1440*var(--dw))]"
                        color="bg-[#3D568F]"
                        shadow="shadow-[4px_4px_0px_0px_#43588d,0px_4px_10px_0px_#000000,inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                    >
                        <h3
                            className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                            Get Started
                        </h3>
                    </ActionButton>
                </Link>
                <div
                    data-hero-intro-curtain
                    className={`absolute left-0 top-0 z-10 h-[945px] w-[1440px] origin-top-left [--curtain-initial-x:366px] [--curtain-end-x:-338.13px] ${isIntroDone ? "pointer-events-none" : ""}`}
                    style={{
                        scale: "calc(var(--dw) / 1440px)",
                    }}
                >
                    <div
                        className="absolute inset-0 translate-x-[300px]"
                    >
                        <div
                            className="absolute inset-0 animate-[curtain-slide_3s_ease-in-out_forwards]"
                            onAnimationEnd={() => setIsIntroDone(true)}
                        >
                            {curtainStripes.map((stripe, index) => (
                                <div
                                    key={index}
                                    className={`absolute left-0 top-0 h-full w-24 ${stripe}`}>
                                </div>
                            ))}
                            <Image
                                src="/ui/snappy-landing-hand.png"
                                alt="snappy-hand"
                                width={500}
                                height={500}
                                className="w-[168px] h-auto object-cover z-20 absolute left-0 bottom-32 translate-x-80 rotate-1"
                                style={{
                                    "--curtain-hand-x": "calc(326px - (100vw - 1440px) * 0.2894736842)",
                                    "--curtain-hand-bottom": "clamp(calc(144 / 1440 * var(--dw)), calc(144px + (100vw - 1440px) * 0.3333333333), 220px)",
                                } as React.CSSProperties}
                            />
                        </div>
                    </div>
                </div>
                <div
                    className="absolute top-0 left-[calc(-70/1440*var(--dw))] bottom-0 z-45 border-r-[calc(5/1440*var(--dw))] border-[#bcaab0]"
                    style={
                        {
                            "--pink-stripe-width": "calc(55/1440*var(--dw))",
                            "--pink-stripe-gap": "calc(26/1440*var(--dw))",
                            width: "calc(358/1440*var(--dw))",
                            backgroundColor: "#fbe6ee",
                            backgroundImage:
                                "linear-gradient(to right, #f6d2dc 0 var(--pink-stripe-width), transparent var(--pink-stripe-width) 100%)",
                            backgroundSize:
                                "calc(var(--pink-stripe-width) + var(--pink-stripe-gap)) 100%",
                            backgroundRepeat: "repeat",
                            backgroundPosition: "calc(var(--pink-stripe-width)) top",
                        } as React.CSSProperties
                    }
                >
                    <Image
                        src="/ui/hero-asset.png"
                        alt=""
                        width={1920}
                        height={1080}
                        className="w-[calc(211/1440*var(--dw))] h-auto absolute bottom-0 left-[calc(70/1440*var(--dw))] right-0"
                    />
                </div>
            </section>
        </>
    );
}

function releaseHeroIntroScrollGuards() {
    const heroWindow = window as HeroIntroScrollWindow;
    const preventScroll = heroWindow.__snapstripHeroIntroPreventScroll;

    if (!preventScroll) return;

    window.removeEventListener("wheel", preventScroll);
    window.removeEventListener("touchmove", preventScroll);
    delete heroWindow.__snapstripHeroIntroPreventScroll;
}
