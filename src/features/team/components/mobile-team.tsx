"use client";

import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import Image from "next/image";
import { relDetails, reyDetails } from "@/components/landing/data/page";
import ActionButton from "@/components/ui/action-button";
import PhotoboothStoryLink from "./photobooth-story-link";

interface MobileTeamProps {
    onOpenDonateModal: () => void;
    isDonateModalOpen: boolean;
}

export default function MobileTeam({
    onOpenDonateModal,
    isDonateModalOpen,
}: MobileTeamProps) {
    return (
        <>
            <section className="w-full flex relative h-auto pb-[calc(130/412*100vw)] justify-center overflow-hidden">
                <div className="w-full flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(28/412*100vw)]">
                    <DefaultButton
                        width={"w-[calc(82/412*100vw)]"}
                        height={"h-[calc(35/412*100vw)]"}
                        className="absolute left-[calc(28/412*100vw)]">
                        <Link href="/" className="flex gap-[calc(4/412*100vw)] justify-center items-center">
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(10/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight">
                                ←
                            </p>
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)] tracking-wide">
                                Back
                            </p>
                        </Link>
                    </DefaultButton>
                    <div className="flex flex-col justify-center items-center">
                        <Image
                            src="/ui/team-title.webp"
                            alt="Team Title"
                            width={831}
                            height={147}
                            sizes="67vw"
                            className="w-[calc(275/412*100vw)] h-auto object-contain mt-[calc(76/412*100vw)]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/412*100vw)] leading-[calc(16/412*100vw)] tracking-tight text-center">
                            Get to know the team behind SnappyStrip!
                        </h2>
                    </div>
                    <Image
                        src="/ui/team-mobile-photo.webp"
                        alt="Team Photo"
                        width={512}
                        height={792}
                        sizes="62vw"
                        loading="eager"
                        fetchPriority="high"
                        className="w-[calc(255/412*100vw)] h-auto object-contain"
                    />
                    <div className="w-full flex flex-col gap-[calc(116/412*100vw)] mt-[calc(56/412*100vw)] relative">
                        <div className="w-full flex flex-col gap-[calc(24/412*100vw)] items-start justify-start">
                            <div className="flex flex-col items-start ml-[calc(32/412*100vw)] gap-[calc(8/412*100vw)]">
                                <h2 className="text-left text-[#3D3538] font-happy font-normal text-[calc(24/412*100vw)] leading-[calc(16/412*100vw)]">
                                    Joyrel Baladjay
                                </h2>
                                <h4 className="text-left text-[#3D3538] font-happy font-normal text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)]">
                                    Designer
                                </h4>
                            </div>
                            <Image
                                src="/ui/rel-mascot.webp"
                                alt="Modes Title"
                                width={1420}
                                height={409}
                                className="w-[calc(338/412*100vw)] absolute h-auto object-contain right-[calc(-134/412*100vw)] top-[calc(-100/412*100vw)]"
                            />
                            <div className="flex flex-col gap-[calc(8/412*100vw)] ml-[calc(32/412*100vw)]">
                                {relDetails.map((contact) => (
                                    <div key={contact.alt} className="flex items-center gap-[calc(8/412*100vw)]">
                                        <a href={contact.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-[calc(22/412*100vw)] h-auto object-contain">
                                            <Image
                                                src={contact.image}
                                                alt={contact.alt}
                                                width={500}
                                                height={500}
                                                className="w-full h-auto object-cover"
                                            />
                                        </a>
                                        <h3 className="text-[calc(14/412*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                            {contact.title}
                                        </h3>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="relative w-full flex flex-col gap-[calc(24/412*100vw)] items-end justify-start">
                            <div className="flex flex-col items-end mr-[calc(36/412*100vw)] gap-[calc(8/412*100vw)]">
                                <h2 className="text-right text-[#3D3538] font-happy font-normal text-[calc(24/412*100vw)] leading-[calc(16/412*100vw)]">
                                    Reynard Rabanal
                                </h2>
                                <h4 className="text-right text-[#3D3538] font-happy font-normal text-[calc(14/412*100vw)] leading-[calc(16/412*100vw)]">
                                    Developer
                                </h4>
                            </div>
                            <Image
                                src="/ui/rey-mascot.webp"
                                alt="Modes Title"
                                width={1420}
                                height={389}
                                className="w-[calc(341/412*100vw)] absolute h-auto object-contain left-[calc(-154/412*100vw)] top-[calc(-90/412*100vw)]"
                            />
                            <div className="flex flex-col gap-[calc(8/412*100vw)] mr-[calc(36/412*100vw)]">
                                {reyDetails.map((contact) => (
                                    <div key={contact.alt} className="flex items-center gap-[calc(8/412*100vw)] justify-end">
                                        <h3 className="text-[calc(14/412*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                            {contact.title}
                                        </h3>
                                        <a href={contact.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-[calc(22/412*100vw)] h-auto object-contain">
                                            <Image
                                                src={contact.image}
                                                alt={contact.alt}
                                                width={500}
                                                height={500}
                                                className="w-full h-auto object-cover"
                                            />
                                        </a>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            <section
                className="relative flex w-full h-[calc(2040/412*100vw)] justify-center bg-[#fdfdf5]">
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto object-contain absolute"
                />
                <div className="relative flex w-full flex-col items-center pt-[calc(128/412*100vw)]">
                    <Image
                        src="/ui/about-photobooth.webp"
                        alt="SnappyStrip photobooth"
                        width={1420}
                        height={794}
                        sizes="78vw"
                        className="w-[calc(320/412*100vw)] h-auto object-contain"
                    />
                    <div className="relative mt-[calc(69.25/412*100vw)] w-[calc(320/412*100vw)]">
                        <Image
                            src="/ui/team-mobile-blue.webp"
                            alt=""
                            width={1420}
                            height={605}
                            className="w-full h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-start">
                            <h2 className="font-happy font-normal text-[#3D568F] text-[calc(24/412*100vw)] mt-[calc(36/412*100vw)]">
                                Why we build<br />SnappyStrip?
                            </h2>

                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(14/412*100vw)] text-center mt-[calc(16/412*100vw)] leading-[calc(19/412*100vw)]">
                                SnappyStrip did not start as<br />it is today. It started as<br />
                                <PhotoboothStoryLink
                                    className="text-[#3D568F]"
                                    iconClassName="h-[calc(12/412*100vw)] w-[calc(12/412*100vw)]"
                                />,
                                a simple web<br />app we built to see what a<br />browser based photobooth<br />could be.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(14/412*100vw)] text-center mt-[calc(24/412*100vw)] leading-[calc(19/412*100vw)]">
                                From the beginning, one<br />thing made it different. We<br />designed all of the photo<br />strips ourselves.
                                We did not<br />use ready made templates.<br />We wanted every strip to<br />feel unique and personal.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(14/412*100vw)] text-center mt-[calc(20/412*100vw)] leading-[calc(19/412*100vw)]">
                                As more people tried it, we<br />noticed something. They<br />were not just taking photos.<br />They were enjoying the<br />experience with
                                the strip<br />designs they liked. We<br />realized that a well designed<br />photo strip can make a<br />special moment feel even<br />more meaningful.
                            </p>
                        </div>
                    </div>
                    <div className="relative mt-[calc(19.81/412*100vw)] w-[calc(352/412*100vw)]">
                        <Image
                            src="/ui/team-mobile-pink.webp"
                            alt=""
                            width={1420}
                            height={717}
                            className="w-full h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-start mt-[calc(338/412*100vw)]">
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(14/412*100vw)] text-center leading-[calc(18/412*100vw)]">
                                That was when we knew this<br />could be more than just a<br />project for us. It could be<br />something people would enjoy<br />at birthdays, weddings,
                                school<br />events, and other celebrations.<br />We wanted everyone to have a<br />photo strip that felt like it<br />belonged to them.
                                Not just a<br />simple picture on a phone, but<br />something they could customize<br />and look back on.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(14/412*100vw)] text-center leading-[calc(18/412*100vw)] mt-[calc(14/412*100vw)]">
                                So we rebuilt it and called it<br />SnappyStrip.
                            </p>
                        </div>
                    </div>
                </div>
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(480/412*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>
            <section className="relative flex w-full h-[calc(700/412*100vw)] justify-center">
                <div className="flex flex-col justify-start items-center mt-[calc(40/412*100vw)] gap-[calc(52/412*100vw)]">
                    <div className="flex flex-col justify-center items-center gap-[calc(12/412*100vw)]">
                        <Image
                            src="/ui/team-help.webp"
                            alt="Help Snappy"
                            width={1420}
                            height={60}
                            className="w-[calc(253/412*100vw)] h-auto object-contain"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(15/412*100vw)] leading-[calc(20/412*100vw)] tracking-tight text-center">
                            Enjoyed SnappyStrip? You can be part<br />of keeping it alive!!
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onOpenDonateModal}
                        aria-haspopup="dialog"
                        aria-expanded={isDonateModalOpen}
                        className="flex"
                    >
                        <ActionButton
                            width="w-[calc(277/412*100vw)]"
                            height="h-[calc(68/412*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                        >
                            <div className="flex flex-row items-center justify-center gap-[calc(8/412*100vw)]">
                                <Image
                                    src="/ui/team-paw.svg"
                                    alt="Snappy's Paw"
                                    width={500}
                                    height={500}
                                    className="w-[calc(26/412*100vw)] h-auto object-contain"
                                />
                                <h3 className="text-[calc(20/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] leading-8">
                                    Support the booth
                                </h3>
                            </div>
                        </ActionButton>
                    </button>
                    <Image
                        src="/ui/team-snappy.webp"
                        alt="Snappy"
                        width={1420}
                        height={500}
                        className="w-[calc(372/412*100vw)] h-auto object-contain mt-[calc(20/412*100vw)]"
                    />
                </div>
            </section>
        </>
    );
}
