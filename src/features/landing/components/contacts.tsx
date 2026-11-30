import Image from "next/image";
import ActionButton from "@/components/ui/action-button";
import { contactDetails, contactEmailHref, contactEmailHrefMobile } from "../data";

export default function Contacts() {
    return (
        <>
            {/* Mobile Contacts */}
            <section
                id="contacts"
                className="block md:hidden w-full relative flex h-[calc(604/412*100vw)] justify-center overflow-hidden scroll-mt-[calc(120/412*100vw)]"
            >
                <div className="w-full flex flex-col items-center justify-start gap-[calc(40/412*100vw)]">
                    <h2 className="text-[calc(24/412*100vw)] font-happy font-normal text-[#3D568F]">
                        Contacts
                    </h2>
                    <div className="w-full h-[calc(392/412*100vw)] bg-[#fdfdf5] flex flex-col gap-[calc(20/412*100vw)] border-t-1 border-b-1 border-[#3b3538] justify-start items-center">
                        <div className="w-[calc(348/412*100vw)] flex gap-[calc(16/412*100vw)] mt-[calc(32/412*100vw)]">
                            <div className="w-[calc(4/412*100vw)] h-[calc(140/412*100vw)] bg-rose-300"></div>
                            <div className="flex flex-col justify-start gap-[calc(16/412*100vw)]">
                                <h2 className="font-quicksand text-[calc(24/412*100vw)] font-bold leading-snug text-[#4F4448] mt-3">
                                    Hi, I’m Snappy!
                                </h2>
                                <p className="text-[calc(16/412*100vw)] font-quicksand font-medium text-[#4F4448]">
                                    If you’ve got questions, want to<br />collaborate with us, or want us to design<br />strips for you. You’re in the right place!
                                </p>
                            </div>
                        </div>

                        <div className="w-[calc(348/412*100vw)] flex flex-col justify-start gap-[calc(32/412*100vw)]">
                            <a href={contactEmailHrefMobile} target="_blank" rel="noopener noreferrer" aria-label="Email SnappyStrip">
                                <ActionButton
                                    width="w-[calc(164/412*100vw)]"
                                    height="h-[calc(40/412*100vw)]"
                                    color="bg-[#3D568F]"
                                    shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)]"
                                >
                                    <div className="flex gap-[calc(8/412*100vw)] w-full items-center">
                                        <span className="w-[calc(20/412*100vw)] h-auto object-contain">
                                            <Image
                                                src="/ui/email-card.svg"
                                                alt=""
                                                width={500}
                                                height={500}
                                                className="w-full h-auto object-cover brightness-0 opacity-80"
                                            />
                                        </span>
                                        <h3 className="text-[calc(16/412*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448]">Email Us</h3>
                                    </div>
                                </ActionButton>
                            </a>

                            <div className="flex flex-col gap-[calc(8/412*100vw)]">
                                {contactDetails.map((contact) => (
                                    <div key={contact.alt} className="flex items-center gap-[calc(8/412*100vw)]">
                                        <a href={contact.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-[calc(20/412*100vw)] h-auto object-contain">
                                            <Image
                                                src={contact.image}
                                                alt={contact.alt}
                                                width={500}
                                                height={500}
                                                className="w-full h-auto object-cover"
                                            />
                                        </a>
                                        <h3 className="text-[calc(16/412*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                            {contact.title}
                                        </h3>
                                    </div>
                                ))}
                            </div>

                            <Image
                                src="/ui/grumpy-snappy.png"
                                alt=""
                                width={500}
                                height={500}
                                className="w-[calc(213/412*100vw)] h-auto object-contain absolute bottom-[calc(80/412*100vw)] left-[calc(197/412*100vw)]"
                            />
                        </div>
                    </div>
                </div>
            </section>

            {/* Tablet Contacts */}
            <section
                id="contactstab"
                className="hidden md:flex lg:hidden w-full relative h-[calc(924/834*100vw)] justify-center overflow-hidden"
            >
                <div className="w-full flex flex-col items-center justify-start gap-[calc(64/834*100vw)] mt-[calc(64/834*100vw)]">
                    <h2 className="font-happy text-[calc(32/834*100vw)] text-[#3D568F] ">
                        Contacts
                    </h2>
                    <div className="w-full h-[calc(552/834*100vw)] bg-[#fdfdf5] flex flex-col gap-[calc(16/834*100vw)] border-t border-b border-[#3b3538] justify-start items-start">
                        <div className="w-full flex gap-[calc(16/834*100vw)] mt-[calc(64/834*100vw)] ml-[calc(64/834*100vw)]">
                            <div className="w-[calc(4/834*100vw)] h-[calc(172/834*100vw)] bg-rose-300"></div>
                            <div className="flex flex-col justify-start gap-[calc(16/834*100vw)]">
                                <h2 className="font-quicksand text-[calc(32/834*100vw)] font-bold leading-snug text-[#4F4448]">
                                    Hi, I’m Snappy!
                                </h2>
                                <p className="text-[calc(24/834*100vw)] font-quicksand font-medium text-[#4F4448]">
                                    If you’ve got questions, want to collaborate<br />with us, or want us to design strips for you.<br />You’re in the right place!
                                </p>
                            </div>
                        </div>
                        <a href={contactEmailHrefMobile} target="_blank" rel="noopener noreferrer" aria-label="Email SnappyStrip">
                            <ActionButton
                                width="w-[calc(197/834*100vw)]"
                                height="h-[calc(58/834*100vw)]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                className="mt-[calc(12/834*100vw)] ml-[calc(64/834*100vw)]"
                                px="px-[calc(24/834*100vw)]"
                            >
                                <div className="flex gap-[calc(8/834*100vw)] w-full items-center">
                                    <span className="w-[calc(26/834*100vw)] h-auto object-contain">
                                        <Image
                                            src="/ui/email-card.svg"
                                            alt=""
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover brightness-0 opacity-80"
                                        />
                                    </span>
                                    <h3 className="text-[calc(24/834*100vw)] font-normal font-happy text-white [-webkit-text-stroke:calc(1/834*100vw)_#4F4448]">
                                        Email Us
                                    </h3>
                                </div>
                            </ActionButton>
                        </a>
                        <div className="flex flex-col gap-[calc(8/834*100vw)] mt-[calc(24/834*100vw)] ml-[calc(64/834*100vw)]">
                            {contactDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/834*100vw)]">
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(30/834*100vw)] h-auto object-contain">
                                        <Image
                                            src={contact.image}
                                            alt={contact.alt}
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover"
                                        />
                                    </a>
                                    <h3 className="text-[calc(24/834*100vw)] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                </div>
                            ))}
                        </div>
                        <Image
                            src="/ui/grumpy-snappy.png"
                            alt=""
                            width={500}
                            height={500}
                            className="w-[calc(368/834*100vw)] h-auto object-contain absolute bottom-[calc(40/834*100vw)] right-[calc(76/834*100vw)]"
                        />
                    </div>
                </div>
            </section>

            {/* Desktop Contacts */}
            <section
                id="contactsdesktop"
                className="hidden lg:flex w-full relative h-[calc(1024/1440*var(--dw))] justify-center overflow-hidden scroll-mt-[calc(48/1440*var(--dw))]"
            >
                <div className="w-full flex flex-col items-center justify-start gap-[calc(88/1440*var(--dw))] mt-[calc(64/1440*var(--dw))]">
                    <h2 className="font-happy text-[calc(32/1440*var(--dw))] text-[#3D568F] ">
                        Contacts
                    </h2>
                    <div className="w-full h-[calc(564/1440*var(--dw))] bg-[#fdfdf5] flex flex-col gap-[calc(16/1440*var(--dw))] border-t border-b border-[#3b3538] justify-start items-start">
                        <div className="w-full flex gap-[calc(16/1440*var(--dw))] mt-[calc(64/1440*var(--dw))] ml-[calc(204/1440*var(--dw))]">
                            <div className="w-[calc(4/1440*var(--dw))] h-[calc(172/1440*var(--dw))] bg-rose-300"></div>
                            <div className="flex flex-col justify-start gap-[calc(16/1440*var(--dw))]">
                                <h2 className="font-quicksand text-[calc(32/1440*var(--dw))] font-bold leading-snug text-[#4F4448]">
                                    Hi, I’m Snappy!
                                </h2>
                                <p className="text-[calc(24/1440*var(--dw))] font-quicksand font-medium text-[#4F4448]">
                                    If you’ve got questions, want to collaborate<br />with us, or want us to design strips for you.<br />You’re in the right place!
                                </p>
                            </div>
                        </div>
                        <a href={contactEmailHref} target="_blank" rel="noopener noreferrer" aria-label="Email SnappyStrip">
                            <ActionButton
                                width="w-[calc(197/1440*var(--dw))]"
                                height="h-[calc(58/1440*var(--dw))]"
                                color="bg-[#3D568F]"
                                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
                                className="mt-[calc(28/1440*var(--dw))] ml-[calc(204/1440*var(--dw))]"
                                px="px-[calc(24/1440*var(--dw))]"
                            >
                                <div className="flex gap-[calc(8/1440*var(--dw))] w-full items-center">
                                    <span className="w-[calc(26/1440*var(--dw))] h-auto object-contain">
                                        <Image
                                            src="/ui/email-card.svg"
                                            alt=""
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover brightness-0 opacity-80"
                                        />
                                    </span>
                                    <h3 className="text-[calc(24/1440*var(--dw))] font-normal font-happy text-white [-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]">
                                        Email Us
                                    </h3>
                                </div>
                            </ActionButton>
                        </a>
                        <div className="flex flex-col gap-[calc(8/1440*var(--dw))] mt-[calc(28/1440*var(--dw))] ml-[calc(204/1440*var(--dw))]">
                            {contactDetails.map((contact) => (
                                <div key={contact.alt} className="flex items-center gap-[calc(8/1440*var(--dw))]">
                                    <a href={contact.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-[calc(30/1440*var(--dw))] h-auto object-contain">
                                        <Image
                                            src={contact.image}
                                            alt={contact.alt}
                                            width={500}
                                            height={500}
                                            className="w-full h-auto object-cover"
                                        />
                                    </a>
                                    <h3 className="text-[calc(24/1440*var(--dw))] font-semibold font-quicksand text-[#4F4448]">
                                        {contact.title}
                                    </h3>
                                </div>
                            ))}
                        </div>
                        <Image
                            src="/ui/grumpy-snappy.svg"
                            alt=""
                            width={500}
                            height={500}
                            className="w-[calc(589/1440*var(--dw))] h-auto object-contain absolute bottom-[calc(180/1440*var(--dw))] right-[calc(92/1440*var(--dw))]"
                        />
                    </div>
                </div>
            </section>
        </>
    );
}
