import ToggleSwitch from "@/components/ui/toggle-switch";

type FlashOptionProps = {
    flash: boolean;
    onFlashChange: (value: boolean) => void;
};

export default function FlashOption({
    flash,
    onFlashChange,
}: FlashOptionProps) {
    return (
        <div className="w-[calc(127/412*100vw)] md:w-[calc(279.5/834*100vw)] lg:w-[calc(415/1440*var(--dw))] h-[calc(47/412*100vw)] md:h-[calc(47/834*100vw)] lg:h-[calc(47/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-white outline-1 sm:outline-[calc(1.5/412*100vw)] md:outline outline-[#3D3538] flex items-center justify-evenly md:justify-between md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] md:gap-[calc(22/834*100vw)] lg:gap-[calc(22/1440*var(--dw))]">
            <p className="text-[#8D8D8D] font-quicksand font-bold text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                Flash
            </p>

            <ToggleSwitch isOn={flash} onChange={onFlashChange} />
        </div>
    );
}