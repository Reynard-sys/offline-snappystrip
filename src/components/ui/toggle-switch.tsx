"use client";

type ToggleSwitchProps = {
    isOn: boolean;
    onChange: (value: boolean) => void;
    label?: string;
};

export default function ToggleSwitch({ isOn, onChange }: ToggleSwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={isOn}
            onClick={() => onChange(!isOn)}
            className={`relative w-[calc(54/412*100vw)] md:w-[calc(54/834*100vw)] lg:w-[calc(54/1440*var(--dw))] h-[calc(23/412*100vw)] md:h-[calc(23/834*100vw)] lg:h-[calc(23/1440*var(--dw))] outline sm:outline-[calc(1.5/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-stone-500 outline-offset-[-1px] 
                rounded-full transition-colors duration-300 
                ease-out ${isOn ? "bg-[#3D568F]" : "bg-stone-50"
                }`}
        >
            <span
                className={`absolute top-[calc(3/412*100vw)] md:top-[calc(3/834*100vw)] lg:top-[calc(3/1440*var(--dw))] left-[calc(4/412*100vw)] md:left-[calc(4/834*100vw)] lg:left-[calc(4/1440*var(--dw))] 
                    w-[calc(17/412*100vw)] md:w-[calc(17/834*100vw)] lg:w-[calc(17/1440*var(--dw))] h-[calc(17/412*100vw)] md:h-[calc(17/834*100vw)] lg:h-[calc(17/1440*var(--dw))] rounded-full bg-[#3D568F] shadow-md 
                    transition-transform duration-500 ease-out ${isOn ? "translate-x-[calc(29/412*100vw)] md:translate-x-[calc(31/834*100vw)] lg:translate-x-[calc(29/1440*var(--dw))] bg-stone-50" : "translate-x-0"
                    }`}
            />
        </button>
    );
}