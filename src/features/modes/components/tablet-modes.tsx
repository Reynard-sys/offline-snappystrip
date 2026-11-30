import Image from "next/image";
import Link from "next/link";
import { Info } from "lucide-react";
import DefaultButton from "@/components/ui/default-button";
import SelectButton from "@/components/ui/select-button";
import ToggleSwitch from "@/components/ui/toggle-switch";
import ActionButton from "@/components/ui/action-button";
import ModePreviewTablet from "@/components/ui/mode-preview-tablet";

interface TabletModesProps {
    selectedTime: string;
    setSelectedTime: (time: string) => void;
    selectedMode: string;
    setSelectedMode: (mode: string) => void;
    isOn: boolean;
    setIsOn: (isOn: boolean) => void;
    onNext: () => void;
}

export default function TabletModes({
    selectedTime,
    setSelectedTime,
    selectedMode,
    setSelectedMode,
    isOn,
    setIsOn,
    onNext,
}: TabletModesProps) {
    return (
        <section className="w-full flex relative h-auto pb-[calc(120/834*100vw)] justify-center overflow-hidden">
            <div className="flex flex-col justify-start items-center mt-[calc(60/834*100vw)]">
                <DefaultButton
                    width={"w-[calc(100/834*100vw)]"}
                    height={"h-[calc(40/834*100vw)]"}
                    className="absolute left-[calc(36/834*100vw)]"
                >
                    <Link href="/options" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                        <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                            ←
                        </p>
                        <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
                            Back
                        </p>
                    </Link>
                </DefaultButton>
                <div className="flex flex-col justify-center items-center gap-[calc(12/834*100vw)]">
                    <Image
                        src="/ui/modes-title.png"
                        alt="Modes Title"
                        width={500}
                        height={500}
                        priority
                        className="w-[calc(176/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                    />
                    <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(21/834*100vw)] tracking-tight text-center">
                        Set your timer, pick your layout,<br />and snap away.
                    </h2>
                </div>
                <ModePreviewTablet selectedMode={selectedMode} />

                <div className="flex flex-col items-center justify-center gap-[calc(20/834*100vw)]">
                    <SelectButton
                        choices={["IG story", "Standard 3", "Standard 4"]}
                        title="Shots and Dimension"
                        rounded="rounded-[calc(40/834*100vw)]"
                        value={selectedMode}
                        onChange={setSelectedMode}
                    />
                    <SelectButton
                        choices={["3s", "5s", "10s"]}
                        title="Timer"
                        rounded="rounded-[calc(40/834*100vw)]"
                        value={selectedTime}
                        onChange={setSelectedTime}
                    />
                    <div className="flex flex-col items-start gap-[calc(8/834*100vw)] justify-start w-[calc(559/834*100vw)] rounded-lg h-[calc(89/834*100vw)] p-[calc(16/834*100vw)] bg-stone-50 outline outline-stone-500">
                        <div className="flex w-full justify-between items-center">
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                                Capture Session Video?
                            </h2>
                            <ToggleSwitch
                                isOn={isOn}
                                onChange={setIsOn}
                            />
                        </div>
                        <div className="flex items-center w-full justify-start gap-[calc(8/834*100vw)]">
                            <Info
                                strokeWidth={2}
                                className="w-[calc(18/834*100vw)] h-auto"
                                color="#8C8C8C"
                            />
                            <h3 className="text-left text-[#8C8C8C] font-quicksand text-inactive font-semibold text-[calc(14/834*100vw)] leading-[calc(16/834*100vw)]">
                                Captures session video, from the first countdown to your final pose.
                            </h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onNext}
                        className="w-[calc(559/834*100vw)] mt-[calc(20/834*100vw)]"
                    >
                        <ActionButton
                            width="w-full"
                            height="h-[calc(56/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
                                Next
                            </h3>
                        </ActionButton>
                    </button>
                </div>
            </div>
        </section>
    );
}
