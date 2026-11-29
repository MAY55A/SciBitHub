import { ContributorProfile } from "@/src/components/profile/contributor-profile";
import { ResearcherProfile } from "@/src/components/profile/researcher-profile";
import { fetchUser } from "@/src/lib/fetch-data";
import { UserRole } from "@/src/types/enums";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { constructMetadata } from "@/src/lib/metadata";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await Promise.resolve(params);
    const user = await fetchUser(id);

    if (!user || user.role === UserRole.ADMIN) {
        return constructMetadata({
            title: "User Not Found",
            path: `/users/${id}`,
        });
    }

    const name = user.username || "User Profile";
    const bio = user.metadata?.bio || `Explore ${name}'s profile, research projects, and contributions on SciBitHub.`;

    return constructMetadata({
        title: name,
        description: bio,
        path: `/users/${id}`,
        image: user.profile_picture || undefined,
        type: "profile",
    });
}

export default async function Page({ ...props }: {
    params: Promise<{ id: string }>
}) {
    const { id } = await props.params;
    const user = await fetchUser(id);

    if (!user || user.role === UserRole.ADMIN) {
        return notFound();
    }

    return (
        <div className="container min-h-[70vh] flex justify-center items-center mt-6">
            {user.role === UserRole.RESEARCHER ? (
                <ResearcherProfile user={user} />
            ) : (
                <ContributorProfile user={user} />
            )}
        </div>
    );
}