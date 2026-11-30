import type { CSSProperties, ReactNode } from "react";

type ImageSource = string | { src: string };

type CollabButtonProps = {
    image?: ImageSource;
    className?: string;
    children?: ReactNode;
    width?: string;
    height?: string;
    shadow?: string;
    px?: string;
    py?: string;
    backgroundSize?: CSSProperties["backgroundSize"];
    backgroundPosition?: CSSProperties["backgroundPosition"];
    style?: CSSProperties;
};

export default function CollabButton({
    image,
    className = "",
    children,
    width = "w-[calc(344/412*100vw)] md:w-[calc(481/834*100vw)] lg:w-[calc(481/1440*var(--dw))]",
    height = "h-[calc(67/412*100vw)] md:h-[calc(67/834*100vw)] lg:h-[calc(80/1440*var(--dw))]",
    shadow = "shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    px = "px-[calc(24/412*100vw)] md:px-[calc(20/834*100vw)] lg:px-[calc(24/1440*var(--dw))]",
    py = "py-[calc(12/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))]",
    backgroundSize = "cover",
    backgroundPosition = "center",
    style,
}: CollabButtonProps) {
    const imageSrc = typeof image === "string" ? image : image?.src;

    return (
        <div
            data-property-1="collab"
            className={`${width} ${height} ${px} ${py} rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] ${shadow} outline-[calc(1/412*100vw)] sm:outline-[calc(1.5/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-offset-[-1px] outline-stone-700 inline-flex justify-center items-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] bg-no-repeat overflow-hidden ${className}`}
            style={{
                ...style,
                backgroundImage: imageSrc ? `url(${imageSrc})` : style?.backgroundImage,
                backgroundSize,
                backgroundPosition,
            }}
        >
            {children ? (
                <div className="text-center justify-start text-white text-base font-normal font-['Happy_School'] leading-8">
                    {children}
                </div>
            ) : null}
        </div>
    );
}
