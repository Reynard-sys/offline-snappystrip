import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/site";

const organizationId = `${SITE_URL}/#organization`;
const websiteId = `${SITE_URL}/#website`;

export function getHomeJsonLd(description: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        url: absoluteUrl("/"),
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/icon.png"),
          width: 519,
          height: 512,
        },
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: absoluteUrl("/"),
        name: SITE_NAME,
        description,
        inLanguage: "en",
        publisher: {
          "@id": organizationId,
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#application`,
        url: absoluteUrl("/"),
        name: SITE_NAME,
        description,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires a modern web browser",
        isAccessibleForFree: true,
        featureList: [
          "Browser-based camera photobooth",
          "Photo upload",
          "Minimalist, premade, and custom photo strip designs",
          "Photo filters and layout customization",
          "Download, email, and QR code sharing",
        ],
        publisher: {
          "@id": organizationId,
        },
      },
    ],
  };
}

type TeamMember = {
  name: string;
  jobTitle: string;
  sameAs: string[];
};

export function getTeamJsonLd(
  description: string,
  teamMembers: TeamMember[],
) {
  const people = teamMembers.map((member, index) => ({
    "@type": "Person",
    "@id": `${SITE_URL}/team#person-${index + 1}`,
    name: member.name,
    jobTitle: member.jobTitle,
    sameAs: member.sameAs,
    worksFor: {
      "@id": organizationId,
    },
  }));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        url: absoluteUrl("/"),
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/icon.png"),
          width: 519,
          height: 512,
        },
        member: people.map((person) => ({
          "@id": person["@id"],
        })),
      },
      ...people,
      {
        "@type": "AboutPage",
        "@id": `${SITE_URL}/team#webpage`,
        url: absoluteUrl("/team"),
        name: `Our Team | ${SITE_NAME}`,
        description,
        inLanguage: "en",
        isPartOf: {
          "@id": websiteId,
        },
        about: {
          "@id": organizationId,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${SITE_URL}/team#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: absoluteUrl("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Our Team",
            item: absoluteUrl("/team"),
          },
        ],
      },
    ],
  };
}
