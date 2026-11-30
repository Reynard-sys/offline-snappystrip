import { ExternalLink } from "lucide-react";

type PhotoboothStoryLinkProps = {
    className: string;
    iconClassName: string;
};

export default function PhotoboothStoryLink({
    className,
    iconClassName,
}: PhotoboothStoryLinkProps) {
    return (
        <a
            href="https://cutephotobooth-smoky.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-[0.2em] align-baseline underline underline-offset-[0.15em] ${className}`}
        >
            <span>Photobooth</span>
            <ExternalLink aria-hidden="true" className={iconClassName} strokeWidth={2.5} />
            <span className="sr-only">opens in a new tab</span>
        </a>
    );
}
