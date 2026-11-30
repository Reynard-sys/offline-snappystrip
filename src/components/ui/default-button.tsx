type DefaultButtonProps = {
    className?: string;
    children?: React.ReactNode;
    width?: string;
    height?: string;
    bg?: string;
    rounded?: string;
    outlineClassName?: string;
    onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
};

export default function DefaultButton({
    className = "",
    children = "Upload",
    width = "w-[calc(144/412*100vw)]",
    height = "h-[calc(36/412*100vw)]",
    bg = "bg-[#3D568F]",
    rounded = "rounded-full",
    outlineClassName = "outline-1 outline-offset-[-1px] outline-stone-700",
    onClick,
}: DefaultButtonProps) {
    return (
        <div
            data-property-1="Button"
            onClick={onClick}
            className={`${width} ${height} px-[calc(8/412*100vw)] md:px-[calc(8/834*100vw)] lg:px-[calc(8/1440*var(--dw))] py-[calc(12/412*100vw)] md:py-[calc(12/834*100vw)] lg:py-[calc(12/1440*var(--dw))] ${bg} ${rounded} shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] ${outlineClassName} inline-flex flex-col justify-center items-center cursor-pointer ${className}`}
        >
            <div className="text-center justify-center text-white text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold font-quicksand leading-[calc(16/412*100vw)] tracking-tight">
                {children}
            </div>
        </div>
    );
}