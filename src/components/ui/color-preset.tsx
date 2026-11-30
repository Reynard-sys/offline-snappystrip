import Image from "next/image";

type ColorPresetProps = {
    colors: string[];
    value: string;
    onChange: (value: string) => void;
    title?: string;
}

export default function ColorPreset({ colors, value, onChange, title }: ColorPresetProps) {
    return (
        <div className="w-[calc(323/412*100vw)] md:w-[calc(518/834*100vw)] lg:w-[calc(538/1440*var(--dw))] flex flex-col items-start gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
            {title && (
                <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#4F4448] leading-[calc(16/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] tracking-wide">
                    {title}
                </h3>
            )}
            <div className="w-[calc(323/412*100vw)] md:w-[calc(518/834*100vw)] lg:w-[calc(538/1440*var(--dw))] flex gap-[calc(21/412*100vw)] md:gap-[calc(45/834*100vw)] lg:gap-[calc(45/1440*var(--dw))] self-center lg:justify-evenly">
                {colors.map((color) => {
                    const isSelected = value === color;
                    const selectedShadow =
                        "shadow-[0px_4.767515659332275px_4.767515659332275px_0px_rgba(0,0,0,0.25),2px_2px_2px_0px_rgba(0,178,255,0.25),0px_0px_4.767515659332275px_0px_rgba(61,86,143,1.00)] sm:shadow-[0px_9.53503131866455px_9.53503131866455px_0px_rgba(0,0,0,0.25),4px_4px_4px_0px_rgba(0,178,255,0.25),0px_0px_9.53503131866455px_0px_rgba(61,86,143,1.00)] md:shadow-[0px_4.767515659332275px_4.767515659332275px_0px_rgba(0,0,0,0.25),2px_2px_2px_0px_rgba(0,178,255,0.25),0px_0px_4.767515659332275px_0px_rgba(61,86,143,1.00)]";

                    return (
                        <button
                            key={color}
                            type="button"
                            onClick={() => onChange(color)}
                            className={`relative w-[calc(48/412*100vw)] md:w-[calc(68/834*100vw)] lg:w-[calc(67/1440*var(--dw))] h-[calc(48/412*100vw)] md:h-[calc(68/834*100vw)] lg:h-[calc(64/1440*var(--dw))] rounded-[calc(10/412*100vw)] md:rounded-[calc(10/834*100vw)] lg:rounded-[calc(10/1440*var(--dw))] border sm:border-[calc(1.5/412*100vw)] md:border flex items-center justify-center ${isSelected ? `border-white ${selectedShadow}` : "border-[#3D3538]"
                                }`}
                            style={{ backgroundColor: color }}
                        >
                            {isSelected && (
                                <Image
                                    src="/ui/snappy-logo.webp"
                                    alt=""
                                    width={500}
                                    height={24}
                                    className="w-[calc(30/412*100vw)] md:w-[calc(42/834*100vw)] lg:w-[calc(42/1440*var(--dw))] h-auto"
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}