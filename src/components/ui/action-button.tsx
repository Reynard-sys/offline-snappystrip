type ActionButtonProps = {
    className?: string;
    children?: React.ReactNode;
    width?: string;
    height?: string;
    color?: string;
    shadow?: string;
    px?: string;
    py?: string;
    onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
};

export default function ActionButton({
    className = "",
    children = "Upload",
    width = "w-[calc(256/412*100vw)]",
    height = "h-[calc(40/412*100vw)]",
    color = "bg-rose-300",
    shadow = "shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]",
    px = "px-[calc(24/412*100vw)] md:px-[calc(20/834*100vw)] lg:px-[calc(24/1440*var(--dw))]",
    py = "py-[calc(12/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))]",
    onClick,
}: ActionButtonProps) {
    return (
        <div
            data-property-1="main"
            onClick={onClick}
            className={`${width} ${height} ${px} ${py} ${color} rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] ${shadow} outline-[calc(1/412*100vw)] sm:outline-[calc(1.5/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-offset-[-1px] outline-stone-700 inline-flex justify-center items-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))] cursor-pointer ${className}`}
        >
            <div className="text-center justify-start text-white text-base font-normal font-['Happy_School'] leading-8">
                {children}
            </div>
        </div>
    );
}