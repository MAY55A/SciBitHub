import type { Metadata } from "next";
import { constructMetadata } from "@/src/lib/metadata";

export const metadata: Metadata = constructMetadata({
    title: "About",
    description: "Learn more about SciBitHub, our mission, privacy policy, and terms of service.",
    path: "/about",
});

export default function AboutLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
