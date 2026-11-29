import { Metadata } from "next";
import { siteMetadata } from "@/src/data/siteMetadata";

interface ConstructMetadataProps {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  type?: "website" | "article" | "profile";
}

export function constructMetadata({
  title,
  description,
  path = "",
  image,
  type = "website",
}: ConstructMetadataProps = {}): Metadata {
  const fullTitle = title ? `${title} | SciBitHub` : (siteMetadata.title as string);
  const fullDescription = description || (siteMetadata.description as string) || "A collaborative platform for research and discussions.";
  const baseUrl = siteMetadata.metadataBase?.toString() || "https://scibithub.tech";
  const url = `${baseUrl}${path}`;
  const imageUrl = image || "/og-image.png";

  return {
    title: fullTitle,
    description: fullDescription,
    alternates: {
      canonical: path || "/",
    },
    openGraph: {
      title: fullTitle,
      description: fullDescription,
      url,
      siteName: "SciBitHub",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: fullTitle,
        },
      ],
      type,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: fullDescription,
      images: [imageUrl],
    },
  };
}
