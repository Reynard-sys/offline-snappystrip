import { Move } from "lucide-react";
type PinchResizeButtonProps = {
    className?: string;
    label?: string;
    onClick?: () => void;
};
export default function PinchResizeButton({
    className = "",
    label = "Click to Resize/Reposition",
    onClick,
}: PinchResizeButtonProps) {
    return (
        <div
            role={onClick ? "button" : undefined}
            onClick={onClick}
            className={`w-[calc(140/412*100vw)] h-[calc(60/412*100vw)] flex flex-col items-center justify-center gap-[calc(3/412*100vw)] px-[calc(6/412*100vw)] py-[calc(9/412*100vw)] rounded-[calc(6/412*100vw)] bg-white/50 border border-[#fff4fa] md:w-[calc(140/834*100vw)] md:h-[calc(60/834*100vw)] md:gap-[calc(3/834*100vw)] md:px-[calc(6/834*100vw)] md:py-[calc(9/834*100vw)] md:rounded-[calc(6/834*100vw)] lg:w-[calc(140/1440*var(--dw))] lg:h-[calc(60/1440*var(--dw))] lg:gap-[calc(3/1440*var(--dw))] lg:px-[calc(6/1440*var(--dw))] lg:py-[calc(9/1440*var(--dw))] lg:rounded-[calc(6/1440*var(--dw))] ${className}`}
        >
            <Move
                strokeWidth={2}
                className="w-[calc(19/412*100vw)] h-auto text-[#4F4448] md:w-[calc(19/834*100vw)] lg:w-[calc(19/1440*var(--dw))]"
            />
            <span className="font-quicksand text-[calc(9/412*100vw)] font-bold text-[#4F4448] text-center tracking-[0.21px] leading-[1] md:text-[calc(9/834*100vw)] lg:text-[calc(9/1440*var(--dw))]">
                {label}
            </span>
        </div>
    );
}
