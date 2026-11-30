"use client";

import Link from "next/link";
import DefaultButton from "@/components/ui/default-button";
import Image from "next/image";
import { relDetails, reyDetails } from "@/components/landing/data/page";
import ActionButton from "@/components/ui/action-button";
import PhotoboothStoryLink from "./photobooth-story-link";

interface TabletTeamProps {
    onOpenDonateModal: () => void;
    isDonateModalOpen: boolean;
}

export default function TabletTeam({
    onOpenDonateModal,
    isDonateModalOpen,
}: TabletTeamProps) {
    return (
        <>
            <section className="w-full flex flex-col relative h-auto pb-[calc(80/834*100vw)] justify-center items-center overflow-hidden gap-[calc(42/834*100vw)]">
                <div className="flex flex-col justify-start items-center mt-[calc(60/834*100vw)]">
                    <DefaultButton
                        width={"w-[calc(100/834*100vw)]"}
                        height={"h-[calc(40/834*100vw)]"}
                        className="absolute left-[calc(36/834*100vw)]"
                    >
                        <Link href="/" className="flex gap-[calc(4/834*100vw)] justify-center items-center">
                            <p className="text-[#FEF7FF] font-quicksand font-bold text-[calc(12/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight">
                                ←
                            </p>
                            <p className="text-[#FEF7FF] font-quicksand font-semibold text-[calc(16/834*100vw)] leading-[calc(16/834*100vw)] tracking-wide">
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
                            sizes="33vw"
                            className="w-[calc(275/834*100vw)] h-auto object-contain mt-[calc(76/834*100vw)]"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(16/834*100vw)] tracking-tight text-center">
                            Get to know the team behind SnappyStrip!
                        </h2>
                    </div>
                    <Image
                        src="/ui/team-mobile-photo.webp"
                        alt="Team Photo"
                        width={512}
                        height={792}
                        sizes="38vw"
                        className="w-[calc(317/834*100vw)] h-auto object-contain mt-[calc(58/834*100vw)] z-10"
                    />
                    <Image
                        src="/ui/rel-mascot.webp"
                        alt="Modes Title"
                        width={339}
                        height={409}
                        className="w-[calc(338/834*100vw)] absolute h-auto object-contain left-[calc(44/834*100vw)] top-[calc(320/834*100vw)]"
                    />
                    <Image
                        src="/ui/rey-mascot.webp"
                        alt="Modes Title"
                        width={342}
                        height={389}
                        className="w-[calc(341/834*100vw)] absolute h-auto object-contain right-[calc(48/834*100vw)] top-[calc(337/834*100vw)]"
                    />
                </div>
                <div className="flex w-[calc(702/834*100vw)] h-auto justify-between items-center">
                    <div className="w-full flex flex-col gap-[calc(24/834*100vw)] items-start justify-start">
                        <div className="flex flex-col items-start ml-[calc(32/834*100vw)] gap-[calc(8/834*100vw)]">
                            <h2 className="text-left text-[#3D3538] font-happy font-normal text-[calc(24/834*100vw)] leading-[calc(16/834*100vw)]">
                                Joyrel Baladjay
                            </h2>
                            <h4 className="text-left text-[#3D3538] font-happy font-normal text-[calc(14/834*100vw)] leading-[calc(16/834*100vw)]">
                                Designer
                            </h4>
                        </div>
                        <div className="flex flex-col gap-[calc(8/834*100vw)] ml-[calc(32/834*100vw)]">
                            {relDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/834*100vw)]">
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(22/834*100vw)] h-auto object-contain">
                                        <Image
                                            src={contact.image}
                                            alt={contact.alt}
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover"
                                        />
                                    </a>
                                    <h3 className="text-[calc(14/834*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="relative w-full flex flex-col gap-[calc(24/834*100vw)] items-end justify-start">
                        <div className="flex flex-col items-end mr-[calc(36/834*100vw)] gap-[calc(8/834*100vw)]">
                            <h2 className="text-right text-[#3D3538] font-happy font-normal text-[calc(24/834*100vw)] leading-[calc(16/834*100vw)]">
                                Reynard Rabanal
                            </h2>
                            <h4 className="text-right text-[#3D3538] font-happy font-normal text-[calc(14/834*100vw)] leading-[calc(16/834*100vw)]">
                                Developer
                            </h4>
                        </div>
                        <div className="flex flex-col gap-[calc(8/834*100vw)] mr-[calc(36/834*100vw)]">
                            {reyDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/834*100vw)] justify-end">
                                    <h3 className="text-[calc(14/834*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(22/834*100vw)] h-auto object-contain">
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
                className="relative flex w-full h-[calc(3256/834*100vw)] justify-center bg-[#fdfdf5]">
                <Image
                    src="/ui/about-ui.png"
                    alt="Curtain Design"
                    width={500}
                    height={500}
                    className="w-[calc(834/834*100vw)] h-auto object-contain absolute"
                />
                <div className="relative flex w-full flex-col items-center pt-[calc(152/834*100vw)]">
                    <Image
                        src="/ui/about-photobooth.webp"
                        alt="SnappyStrip photobooth"
                        width={678}
                        height={794}
                        sizes="78vw"
                        className="w-[calc(569/834*100vw)] h-auto object-contain"
                    />
                    <div className="relative mt-[calc(69.25/834*100vw)] w-[calc(557/834*100vw)]">
                        <Image
                            src="/ui/team-tablet-blue.svg"
                            alt=""
                            width={301}
                            height={605}
                            className="w-full h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-start">
                            <h2 className="font-happy font-normal text-[#3D568F] text-[calc(30/834*100vw)] mt-[calc(68/834*100vw)] leading-[calc(40/834*100vw)]">
                                Why we build<br />SnappyStrip?
                            </h2>

                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center mt-[calc(36/834*100vw)] leading-[calc(28/834*100vw)]">
                                SnappyStrip did not start as it is<br />today. It started as{" "}
                                <PhotoboothStoryLink
                                    className="text-[#3D568F]"
                                    iconClassName="h-[calc(18/834*100vw)] w-[calc(18/834*100vw)]"
                                />,<br />
                                a simple web app we built to see<br />what a browser based<br />photobooth could be.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center mt-[calc(32/834*100vw)] leading-[calc(28/834*100vw)]">
                                From the beginning, one thing<br />made it different. We designed<br />all of the photo strips ourselves.<br />
                                We did not use ready made<br />templates. We wanted every<br />strip to feel unique and<br />personal.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center mt-[calc(32/834*100vw)] leading-[calc(28/834*100vw)]">
                                As more people tried it, we<br />noticed something. They were<br />not just taking photos. They<br />were enjoying the experience<br />with
                                the strip designs they liked.<br />We realized that a well designed<br />photo strip can make a special<br />moment feel even more<br />meaningful.
                            </p>
                        </div>
                    </div>
                    <div className="relative mt-[calc(88/834*100vw)] w-[calc(594/834*100vw)]">
                        <Image
                            src="/ui/team-mobile-pink.webp"
                            alt=""
                            width={357}
                            height={717}
                            className="w-full h-auto object-contain"
                        />
                        <div className="absolute inset-0 flex flex-col items-center justify-start mt-[calc(568/834*100vw)]">
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center leading-[calc(30/834*100vw)]">
                                That was when we knew this<br />could be more than just a<br />project for us. It could be<br />something people would enjoy<br />at birthdays, weddings,
                                school<br />events, and other celebrations.<br />We wanted everyone to have a<br />photo strip that felt like it<br />belonged to them.
                                Not just a<br />simple picture on a phone, but<br />something they could<br />customize and look back on.
                            </p>
                            <p className="font-quicksand font-bold text-[#3D568F] text-[calc(24/834*100vw)] text-center leading-[calc(28/834*100vw)] mt-[calc(28/834*100vw)]">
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
                    className="w-[calc(834/834*100vw)] h-auto bottom-0 object-contain absolute rotate-180"
                />
            </section>
            <section className="relative flex w-full h-[calc(894/834*100vw)] justify-center">
                <div className="flex flex-col justify-start items-center mt-[calc(40/834*100vw)] gap-[calc(52/834*100vw)]">
                    <div className="flex flex-col justify-center items-center gap-[calc(12/834*100vw)]">
                        <Image
                            src="/ui/team-help.webp"
                            alt="Help Snappy"
                            width={254}
                            height={60}
                            className="w-[calc(338/834*100vw)] h-auto object-contain"
                        />
                        <h2 className="text-[#4F4448] font-quicksand font-bold text-[calc(18/834*100vw)] leading-[calc(20/834*100vw)] tracking-tight text-center">
                            Enjoyed SnappyStrip? You can be part of keeping it<br />alive!!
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
                            width="w-[calc(461/834*100vw)]"
                            height="h-[calc(68/834*100vw)]"
                            color="bg-[#3D568F]"
                            shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                        >
                            <div className="flex flex-row items-center justify-center gap-[calc(8/834*100vw)]">
                                <Image
                                    src="/ui/team-paw.svg"
                                    alt="Snappy's Paw"
                                    width={500}
                                    height={500}
                                    className="w-[calc(32/834*100vw)] h-auto object-contain"
                                />
                                <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448] leading-8">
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
                        className="w-[calc(640/834*100vw)] h-auto object-contain mt-[calc(20/834*100vw)]"
                    />
                </div>
            </section>
        </>
    );
}
