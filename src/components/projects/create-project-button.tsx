import { ChevronRight } from "lucide-react";
import Link from "../custom/Link";
import { Button } from "../ui/button";
import { getCurrentUserRole } from "@/src/lib/services/permissions-service";
import { UserRole } from "@/src/types/enums";

export const CreateProjectButton = async () => {
    const userRole = await getCurrentUserRole();

    return !userRole || userRole === UserRole.RESEARCHER ?
        <Button asChild className="max-w-44 w-fit flex gap-2 font-bold">
            <Link href={'/projects/create'}>
                Start a Project
                <ChevronRight size={14} />
            </Link>
        </Button>
        : null;
}