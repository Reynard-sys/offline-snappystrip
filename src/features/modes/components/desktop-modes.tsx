import Image from "next/image";
import Link from "next/link";
import { Info } from "lucide-react";
import DefaultButton from "@/components/ui/default-button";
import SelectButton from "@/components/ui/select-button";
import ToggleSwitch from "@/components/ui/toggle-switch";
import ActionButton from "@/components/ui/action-button";
import ModePreviewDesktop from "@/components/ui/mode-preview-desktop";

interface DesktopModesProps {
    selectedTime: string;
    setSelectedTime: (time: string) => void;
    selectedMode: string;
    setSelectedMode: (mode: string) => void;
    isOn: boolean;
    setIsOn: (isOn: boolean) => void;
    onNext: () => void;
}

export default function DesktopModes({
    selectedTime,
    setSelectedTime,
    selectedMode,
    setSelectedMode,
    isOn,
    setIsOn,
    onNext,
}: DesktopModesProps) {
    return (
        <section className="w-full flex relative h-[calc(900/1440*var(--dw))] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                <DefaultButton
                    width={"w-[calc(85/1440*var(--dw))]"}
                    height={"h-[calc(36/1440*var(--dw))]"}
                    className="absolute left-[calc(132/1440*var(--dw))]"
                >
                    <Link href="/options" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex flex-col justify-center items-center gap-[calc(12/1440*var(--dw))]">
                    <Image
                        src="/ui/modes-title.png"
                        alt="Modes Title"
                        width={500}
                        height={500}
                        priority
                        className="w-[calc(182/1440*var(--dw))] h-auto object-contain mt-[calc(84/1440*var(--dw))]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(21/1440*var(--dw))] tracking-tight text-center">
                        Set your timer, pick your layout, and snap away.
                    </h2>
                </div>
                <div className="flex gap-[calc(120/1440*var(--dw))] items-start justify-start mt-[calc(44/1440*var(--dw))]">
                    <ModePreviewDesktop selectedMode={selectedMode} />
                    <div className="flex flex-col items-center justify-center gap-[calc(20/1440*var(--dw))] mt-[calc(-36/1440*var(--dw))]">
                        <SelectButton
                            choices={["IG story", "Standard 3", "Standard 4"]}
                            title="Shots and Dimension"
                            rounded="rounded-[calc(40/1440*var(--dw))]"
                            value={selectedMode}
                            onChange={setSelectedMode}
                        />
                        <SelectButton
                            choices={["3s", "5s", "10s"]}
                            title="Timer"
                            rounded="rounded-[calc(40/1440*var(--dw))]"
                            value={selectedTime}
                            onChange={setSelectedTime}
                        />
                        <div className="flex flex-col items-start gap-[calc(8/1440*var(--dw))] justify-start w-[calc(559/1440*var(--dw))] rounded-lg h-[calc(89/1440*var(--dw))] p-[calc(16/1440*var(--dw))] bg-stone-50 outline outline-stone-500">
                            <div className="flex w-full justify-between items-center">
                                <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                                    Capture Session Video?
                                </h2>
                                <ToggleSwitch
                                    isOn={isOn}
                                    onChange={setIsOn}
                                />
                            </div>
                            <div className="flex items-center w-full justify-start gap-[calc(8/1440*var(--dw))]">
                                <Info
                                    strokeWidth={2}
                                    className="w-[calc(18/1440*var(--dw))] h-auto"
                                    color="#8C8C8C"
                                />
                                <h3 className="text-left text-[#8C8C8C] font-quicksand text-inactive font-semibold text-[calc(14/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                    Captures session video, from the first countdown to your final pose.
                                </h3>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onNext}
                            className="w-[calc(559/1440*var(--dw))] mt-[calc(20/1440*var(--dw))]"
                        >
                            <ActionButton
                                width="w-full"
                                height="h-[calc(55/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                    Next
                                </h3>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
