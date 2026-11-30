"use client";

import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import Image from "next/image";
import { relDetails, reyDetails } from "@/components/landing/data/page";
import ActionButton from "@/components/ui/action-button";
import PhotoboothStoryLink from "./photobooth-story-link";

interface DesktopTeamProps {
    onOpenDonateModal: () => void;
    isDonateModalOpen: boolean;
}

export default function DesktopTeam({
    onOpenDonateModal,
    isDonateModalOpen,
}: DesktopTeamProps) {
    return (
        <>
            <section className="w-full flex flex-col relative h-[calc(995/1440*var(--dw))] justify-center items-center overflow-hidden">
                <div className="flex flex-col justify-start items-center mt-[calc(44/1440*var(--dw))] gap-[calc(24/1440*var(--dw))]">
                    <DefaultButton
                        width={"w-[calc(85/1440*var(--dw))]"}
                        height={"h-[calc(36/1440*var(--dw))]"}
                        className="absolute left-[calc(132/1440*var(--dw))] top-[calc(42/1440*var(--dw))]"
                    >
                        <Link href="/" className="flex gap-[calc(4/1440*var(--dw))] justify-center items-center">
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight">
                                ←
                            </p>
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-wide">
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
                            sizes="26vw"
                            className="w-[calc(373/1440*var(--dw))] h-auto object-contain mt-[calc(48/1440*var(--dw))]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(17/1440*var(--dw))] leading-[calc(16/1440*var(--dw))] tracking-tight text-center">
                            Get to know the team behind SnappyStrip!
                        </h2>
                    </div>
                    <Image
                        src="/ui/team-mobile-photo.webp"
                        alt="Team Photo"
                        width={512}
                        height={792}
                        sizes="27vw"
                        className="w-[calc(376/1440*var(--dw))] h-auto object-contain mt-[calc(58/1440*var(--dw))] z-10"
                    />
                    <Image
                        src="/ui/rel-mascot.webp"
                        alt="Joyrel Mascot"
                        width={1420}
                        height={409}
                        className="w-[calc(483/1440*var(--dw))] absolute h-auto object-contain left-[calc(215/1440*var(--dw))] top-[calc(231/1440*var(--dw))]"
                    />
                    <Image
                        src="/ui/rey-mascot.webp"
                        alt="Reynard Mascot"
                        width={1420}
                        height={389}
                        className="w-[calc(506/1440*var(--dw))] absolute h-auto object-contain right-[calc(255/1440*var(--dw))] top-[calc(260/1440*var(--dw))]"
                    />
                </div>
                <div className="flex w-[calc(1350/1440*var(--dw))] h-auto -translate-y-full justify-between items-center">
                    <div className="w-full flex flex-col gap-[calc(24/1440*var(--dw))] items-start justify-start">
                        <div className="flex flex-col items-start ml-[calc(32/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                            <h2 className="text-left text-[#3D3538] font-happy font-normal text-[calc(24/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                Joyrel Baladjay
                            </h2>
                            <h4 className="text-left text-[#3D3538] font-happy font-normal text-[calc(14/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                Designer
                            </h4>
                        </div>
                        <div className="flex flex-col gap-[calc(8/1440*var(--dw))] ml-[calc(32/1440*var(--dw))]">
                            {relDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/1440*var(--dw))]">
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(22/1440*var(--dw))] h-auto object-contain">
                                        <Image
                                            src={contact.image}
                                            alt={contact.alt}
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover"
                                        />
                                    </a>
                                    <h3 className="text-[calc(14/1440*var(--dw))] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="relative w-full flex flex-col gap-[calc(24/1440*var(--dw))] items-end justify-start">
                        <div className="flex flex-col items-end mr-[calc(36/1440*var(--dw))] gap-[calc(12/1440*var(--dw))]">
                            <h2 className="text-right text-[#3D3538] font-happy font-normal text-[calc(24/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                Reynard Rabanal
                            </h2>
                            <h4 className="text-right text-[#3D3538] font-happy font-normal text-[calc(14/1440*var(--dw))] leading-[calc(16/1440*var(--dw))]">
                                Developer
                            </h4>
                        </div>
                        <div className="flex flex-col gap-[calc(8/1440*var(--dw))] mr-[calc(36/1440*var(--dw))]">
                            {reyDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/1440*var(--dw))] justify-end">
                                    <h3 className="text-[calc(14/1440*var(--dw))] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(22/1440*var(--dw))] h-auto object-contain">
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
            </section>
            <section
                className="relative flex w-full h-[calc(1322/1440*var(--dw))] justify-center bg-[#fdfdf5]">
                <Image
                    src="/ui/about-desktop-ui.png"
                    alt="about-desktop-ui"
                    width={1440}
                    height={1026}
                    className="w-full h-auto object-contain absolute"
                />
                <div className="relative flex w-full flex-col items-center pt-[calc(172/1440*var(--dw))]">
                    <div className="flex flex-col relative mt-[calc(0/1440*var(--dw))] w-full items-center">
                        <Image
                            src="/ui/team-desktop-blue.webp"
                            alt=""
                            width={1420}
                            height={509}
                            className="w-[calc(1157/1440*var(--dw))] h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-start justify-start translate-x-[calc(630/1440*var(--dw))]">
                            <h2 className="font-happy font-normal text-[#3D568F] text-[calc(24/1440*var(--dw))] mt-[calc(68/1440*var(--dw))] leading-[calc(40/1440*var(--dw))]">
                                Why we build SnappyStrip?
                            </h2>

                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-left mt-[calc(20/1440*var(--dw))] leading-[calc(24/1440*var(--dw))]">
                                SnappyStrip did not start as it is today. It started as{" "}
                                <PhotoboothStoryLink
                                    className="text-[#3D568F]"
                                    iconClassName="h-[calc(14/1440*var(--dw))] w-[calc(14/1440*var(--dw))]"
                                />,
                                a<br />simple web app we built to see what a browser based photobooth<br />could be.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-left mt-[calc(20/1440*var(--dw))] leading-[calc(24/1440*var(--dw))]">
                                From the beginning, one thing made it different. We designed all of<br />the photo strips ourselves.
                                We did not use ready made templates. We<br />wanted every strip to feel unique and personal.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-left mt-[calc(20/1440*var(--dw))] leading-[calc(24/1440*var(--dw))]">
                                As more people tried it, we noticed something. They were not just<br />taking photos. They were enjoying the experience with
                                the strip designs<br />they liked. We realized that a well designed photo strip can make a<br />special moment feel even more meaningful.
                            </p>
                        </div>
                    </div>
                    <div className="relative mt-[calc(88/1440*var(--dw))] w-[calc(1132/1440*var(--dw))]">
                        <Image
                            src="/ui/team-desktop-pink.webp"
                            alt=""
                            width={1420}
                            height={421}
                            className="w-full h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-start justify-start mt-[calc(72/1440*var(--dw))] translate-x-[calc(86/1440*var(--dw))]">
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-center leading-[calc(24/1440*var(--dw))]">
                                That was when we knew this could be more than just a project for us. It could<br />be something people would enjoy at birthdays, weddings,
                                school events, and<br />other celebrations. We wanted everyone to have a photo strip that felt like it<br />belonged to them.
                                Not just a simple picture on a phone, but something they<br />could customize and look back on.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(18/1440*var(--dw))] text-center leading-[calc(28/1440*var(--dw))] mt-[calc(20/1440*var(--dw))] translate-x-[calc(156/1440*var(--dw))]">
                                So we rebuilt it and called it SnappyStrip.
                            </p>
                        </div>
                    </div>
                </div>
                <Image
                    src="/ui/about-desktop-ui.png"
                    alt="Curtain Design"
                    width={1440}
                    height={1026}
                    className="w-full h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>
            <section className="relative flex w-full h-[calc(620/1440*var(--dw))] justify-center">
                <div className="flex justify-start items-center mt-[calc(40/1440*var(--dw))] gap-[calc(52/1440*var(--dw))]">
                    <Image
                        src="/ui/team-snappy.webp"
                        alt="Snappy"
                        width={1420}
                        height={500}
                        className="w-[calc(640/1440*var(--dw))] h-auto object-contain mt-[calc(254/1440*var(--dw))] "
                    />

                    <div className="flex flex-col justify-center items-center gap-[calc(40/1440*var(--dw))]">
                        <div className="flex flex-col justify-center items-center gap-[calc(0/1440*var(--dw))]">
                            <Image
                                src="/ui/team-help.webp"
                                alt="Help Snappy"
                                width={1420}
                                height={60}
                                className="w-[calc(338/1440*var(--dw))] h-auto object-contain"
                            />
                            <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/1440*var(--dw))] leading-[calc(20/1440*var(--dw))] tracking-tight text-center">
                                Enjoyed SnappyStrip? You can be part of keeping it alive!!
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
                                width="w-[calc(461/1440*var(--dw))]"
                                height="h-[calc(70/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                            >
                                <div className="flex flex-row items-center justify-center gap-[calc(8/1440*var(--dw))]">
                                    <Image
                                        src="/ui/team-paw.svg"
                                        alt="Snappy's Paw"
                                        width={500}
                                        height={500}
                                        className="w-[calc(32/1440*var(--dw))] h-auto object-contain"
                                    />
                                    <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448] leading-8">
                                        Support the booth
                                    </h3>
                                </div>
                            </ActionButton>
                        </button>
                    </div>
                </div>
            </section>
        </>
    );
}
