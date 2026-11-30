import Image from "next/image";
import Link from "next/link";
import { Info } from "lucide-react";
import DefaultButton from "@/components/ui/default-button";
import SelectButton from "@/components/ui/select-button";
import ToggleSwitch from "@/components/ui/toggle-switch";
import ActionButton from "@/components/ui/action-button";
import ModePreview from "@/components/ui/mode-preview";

interface MobileModesProps {
    selectedTime: string;
    setSelectedTime: (time: string) => void;
    selectedMode: string;
    setSelectedMode: (mode: string) => void;
    isOn: boolean;
    setIsOn: (isOn: boolean) => void;
    onNext: () => void;
}

export default function MobileModes({
    selectedTime,
    setSelectedTime,
    selectedMode,
    setSelectedMode,
    isOn,
    setIsOn,
    onNext,
}: MobileModesProps) {
    return (
        <section className="w-full flex relative h-[calc(1260/412*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(32/412*100vw)] gap-[calc(40/412*100vw)]">
                <DefaultButton
                    width={"w-[calc(82/412*100vw)]"}
                    height={"h-[calc(35/412*100vw)]"}
                    className="absolute left-[calc(28/412*100vw)]"
                >
                    <Link href="/options" className="flex gap-[calc(4/412*100vw)] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex flex-col justify-center items-center gap-[calc(12/412*100vw)]">
                    <Image
                        src="/ui/modes-title.png"
                        alt="Modes Title"
                        width={500}
                        height={500}
                        priority
                        className="w-[calc(120/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                        Set your timer, pick your layout,<br />and snap away.
                    </h2>
                </div>
                <ModePreview selectedMode={selectedMode} />

                <div className="flex flex-col items-center justify-center gap-[calc(20/412*100vw)]">
                    <SelectButton
                        choices={["IG story", "Standard 3", "Standard 4"]}
                        title="Shots and Dimension"
                        width="w-[calc(360/412*100vw)]"
                        height="h-[calc(52/412*100vw)]"
                        rounded="rounded-[calc(40/412*100vw)]"
                        value={selectedMode}
                        onChange={setSelectedMode}
                    />
                    <SelectButton
                        choices={["3s", "5s", "10s"]}
                        title="Timer"
                        width="w-[calc(360/412*100vw)]"
                        height="h-[calc(52/412*100vw)]"
                        rounded="rounded-[calc(40/412*100vw)]"
                        value={selectedTime}
                        onChange={setSelectedTime}
                    />
                    <div className="flex flex-col items-start gap-[calc(8/412*100vw)] justify-start w-[calc(360/412*100vw)] rounded-lg h-[calc(102/412*100vw)] px-[calc(16/412*100vw)] py-[calc(16/412*100vw)] bg-stone-50 outline sm:outline-[calc(1.5/412*100vw)] outline-stone-500">
                        <div className="flex w-full justify-between items-center">
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(16/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                                Capture Session Video?
                            </h2>
                            <ToggleSwitch
                                isOn={isOn}
                                onChange={setIsOn}
                            />
                        </div>
                        <div className="flex items-center w-full justify-start gap-[calc(8/412*100vw)]">
                            <Info
                                strokeWidth={2}
                                className="w-[calc(16/412*100vw)] h-auto"
                                color="#8C8C8C"
                            />
                            <h3 className="text-left text-[#8C8C8C] font-quicksand text-inactive font-semibold text-[calc(12/412*100vw)] leading-[calc(16/412*100vw)]">
                                Captures session video, from the first countdown to<br />your final pose.
                            </h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onNext}
                        className="absolute mt-[calc(424/412*100vw)] z-2 w-[calc(360/412*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(40/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(18/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                Next
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
