import type { Metadata } from "next";
import JsonLd from "@/components/seo/json-ld";
import { relDetails, reyDetails } from "@/components/landing/data/page";
import { getTeamJsonLd } from "@/lib/seo/schema";
import { TeamView } from "@/features/team";

const teamDescription =
    "Meet the team behind SnappyStrip and the people building a playful way to create personalized digital photostrips.";
const teamTitle = "Our Team | SnappyStrip";

export const metadata: Metadata = {
    title: teamTitle,
    description: teamDescription,
    alternates: {
        canonical: "/team",
    },
    openGraph: {
        type: "website",
        url: "/team",
        siteName: "SnappyStrip",
        title: teamTitle,
        description: teamDescription,
        images: [
            {
                url: "/opengraph-image.png",
                width: 1200,
                height: 630,
                alt: "Create personalized photo strips with SnappyStrip",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: teamTitle,
        description: teamDescription,
        images: ["/opengraph-image.png"],
    },
    robots: {
        index: true,
        follow: true,
    },
};

export default function Team() {
    const teamJsonLd = getTeamJsonLd(teamDescription, [
        {
            name: "Joyrel Baladjay",
            jobTitle: "Designer",
            sameAs: relDetails.map((contact) => contact.link),
        },
        {
            name: "Reynard Rabanal",
            jobTitle: "Developer",
            sameAs: reyDetails.map((contact) => contact.link),
        },
    ]);

    return (
        <>
            <JsonLd data={teamJsonLd} />
            <h1 className="sr-only">{teamTitle}</h1>
            <TeamView />
        </>
    );
}
