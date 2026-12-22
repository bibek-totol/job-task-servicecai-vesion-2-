import type { Metadata } from "next";

export const SITE_URL = "https://servicechai.com";
export const SITE_NAME = "Servicechai";
export const DEFAULT_TITLE =
  "Servicechai | CX Management, BPM & GCC from Bangladesh";
export const DEFAULT_DESCRIPTION =
  "Omnichannel customer care, agentic AI and back-office operations from Bangladesh. COPC-compliant quality, ~15% attrition and up to 30% lower cost.";
export const DEFAULT_OG_IMAGE = "/assets/img/icon-512.png";

export interface PageMetadataOptions {
  path: string;
  title: string;
  description: string;
}

export function buildPageMetadata({
  path,
  title,
  description,
}: PageMetadataOptions): Metadata {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonicalUrl =
    normalizedPath === "/" ? SITE_URL : `${SITE_URL}${normalizedPath}`;
  const hasBrand = /servicechai/i.test(title);
  const fullTitle = hasBrand ? title : `${title} | ${SITE_NAME}`;

  return {
    title: hasBrand ? { absolute: title } : title,
    description,
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 512,
          height: 512,
          alt: SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary",
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}
