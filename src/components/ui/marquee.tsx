"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type MarqueeImage = {
    src: string;
    width: number;
    height: number;
};

type MarqueeProps = {
    images: readonly MarqueeImage[];
    rotations: readonly string[];
};

const MARQUEE_SPEED_PX_PER_MS = (1.3 * 60) / 1000;

const getResponsiveSizes = ({ width, height }: MarqueeImage) => {
    const aspectRatio = width / height;
    const mobileWidth = aspectRatio * (340 / 412) * 100;
    const tabletWidth = aspectRatio * (540 / 834) * 100;
    const desktopWidth = aspectRatio * (540 / 1440) * 100;

    return `(max-width: 767px) ${mobileWidth.toFixed(2)}vw, (max-width: 1023px) ${tabletWidth.toFixed(2)}vw, ${desktopWidth.toFixed(2)}vw`;
};

export default function Marquee({ images, rotations }: MarqueeProps) {
    const repeatedImages = [...images, ...images];

    const [shouldRenderImages, setShouldRenderImages] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const xRef = useRef(0);
    const startXRef = useRef(0);
    const dragStartXRef = useRef(0);
    const isDraggingRef = useRef(false);

    const paintTrack = useCallback(() => {
        const track = trackRef.current;
        if (!track) return;

        const halfWidth = track.scrollWidth / 2;
        if (halfWidth <= 0) return;

        if (Math.abs(xRef.current) >= halfWidth) {
            xRef.current = 0;
        } else if (xRef.current > 0) {
            xRef.current = -halfWidth;
        }

        track.style.transform = `translate3d(${xRef.current}px, 0, 0)`;
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        if (!container || shouldRenderImages) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;

                setShouldRenderImages(true);
                observer.disconnect();
            },
            { rootMargin: "1200px 0px" },
        );

        observer.observe(container);
        return () => observer.disconnect();
    }, [shouldRenderImages]);

    useEffect(() => {
        if (!shouldRenderImages) return;

        const container = containerRef.current;
        const track = trackRef.current;
        if (!container || !track) return;

        let animationFrame: number | null = null;
        let lastFrameTime: number | null = null;
        let isNearViewport = false;
        const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

        const stopAnimation = () => {
            if (animationFrame !== null) {
                cancelAnimationFrame(animationFrame);
                animationFrame = null;
            }
            lastFrameTime = null;
            track.style.willChange = "auto";
        };

        const animate = (timestamp: number) => {
            if (
                !isNearViewport ||
                document.hidden ||
                reducedMotionQuery.matches
            ) {
                stopAnimation();
                return;
            }

            if (lastFrameTime !== null && !isDraggingRef.current) {
                const elapsed = Math.min(timestamp - lastFrameTime, 50);
                xRef.current -= MARQUEE_SPEED_PX_PER_MS * elapsed;
                paintTrack();
            }

            lastFrameTime = timestamp;
            animationFrame = requestAnimationFrame(animate);
        };

        const startAnimation = () => {
            if (
                animationFrame !== null ||
                !isNearViewport ||
                document.hidden ||
                reducedMotionQuery.matches
            ) {
                return;
            }

            track.style.willChange = "transform";
            animationFrame = requestAnimationFrame(animate);
        };

        const intersectionObserver = new IntersectionObserver(
            ([entry]) => {
                isNearViewport = entry.isIntersecting;

                if (isNearViewport) {
                    startAnimation();
                } else {
                    stopAnimation();
                }
            },
            { rootMargin: "200px 0px" },
        );

        const resizeObserver = new ResizeObserver(paintTrack);
        const handleVisibilityChange = () => {
            if (document.hidden) {
                stopAnimation();
            } else {
                startAnimation();
            }
        };
        const handleReducedMotionChange = () => {
            if (reducedMotionQuery.matches) {
                stopAnimation();
            } else {
                startAnimation();
            }
        };

        intersectionObserver.observe(container);
        resizeObserver.observe(track);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        reducedMotionQuery.addEventListener("change", handleReducedMotionChange);

        return () => {
            stopAnimation();
            intersectionObserver.disconnect();
            resizeObserver.disconnect();
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            reducedMotionQuery.removeEventListener("change", handleReducedMotionChange);
        };
    }, [paintTrack, shouldRenderImages]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === "mouse") {
            e.preventDefault();
        }

        isDraggingRef.current = true;
        startXRef.current = e.clientX;
        dragStartXRef.current = xRef.current;

        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDraggingRef.current) return;

        if (e.pointerType === "mouse") {
            e.preventDefault();
        }

        const dragDistance = e.clientX - startXRef.current;
        xRef.current = dragStartXRef.current + dragDistance;
        paintTrack();
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        isDraggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    return (
        <div
            ref={containerRef}
            className="w-full min-h-[calc(340/412*100vw)] touch-pan-y cursor-grab active:cursor-grabbing md:min-h-[calc(540/834*100vw)] lg:min-h-[calc(540/1440*var(--dw))]"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDragStart={(event) => event.preventDefault()}
        >
            {shouldRenderImages && (
                <div
                    ref={trackRef}
                    className="flex w-max gap-[calc(24/412*100vw)] md:gap-[calc(40/834*100vw)] lg:gap-[calc(40/1440*var(--dw))]"
                >
                    {repeatedImages.map((image, index) => {
                        const isNoRotation = index % 3 === 1;
                        const optimizedBasePath = image.src.replace(/\.jpg$/, "");
                        const smallWidth = Math.round((image.width / image.height) * 720);
                        const largeWidth = Math.round((image.width / image.height) * 1080);

                        return (
                            // The hand-authored srcset avoids 144 large generated srcsets
                            // while still serving pre-sized WebP files at each breakpoint.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                key={`${image.src}-${index}`}
                                src={`${optimizedBasePath}-1080.webp`}
                                srcSet={`${optimizedBasePath}-720.webp ${smallWidth}w, ${optimizedBasePath}-1080.webp ${largeWidth}w`}
                                alt=""
                                aria-hidden="true"
                                width={largeWidth}
                                height={1080}
                                sizes={getResponsiveSizes(image)}
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                                className={`
                                    h-[calc(340/412*100vw)]
                                    md:h-[calc(540/834*100vw)]
                                    lg:h-[calc(540/1440*var(--dw))]
                                    w-auto
                                    shrink-0
                                    select-none
                                    object-cover
                                    pointer-events-none
                                    ${rotations[index % rotations.length]}
                                    ${isNoRotation ? "translate-y-[calc(5/412*100vw)] md:translate-y-[calc(5/834*100vw)] lg:translate-y-[calc(5/1440*var(--dw))]" : ""}
                                `}
                            />
                        );
                    })}
                </div>
            )}
        </div>
    );
}
