'use client'

import { ActivityStatus } from "@/src/types/enums"
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { RadioGroup, RadioGroupItem } from "../ui/radio-group";
import { Label } from "../ui/label";

export function ActivityStatusSelection() {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const { replace } = useRouter();
    const [, startTransition] = useTransition();
    const params = new URLSearchParams(searchParams);
    const currentStatus = params.get('activityStatus') as ActivityStatus ?? "all";
    // Follows the URL, but shows the clicked status right away while the page is loading
    const [selectedStatus, setSelectedStatus] = useOptimistic<ActivityStatus | "all">(currentStatus);

    const handleFilter = (status: ActivityStatus | "all") => {
        params.set('page', '1');
        if (status !== "all") {
            params.set('activityStatus', status);
        } else {
            params.delete('activityStatus');
        }
        startTransition(() => {
            setSelectedStatus(status);
            replace(`${pathname}?${params.toString()}`, { scroll: false });
        });
    };

    return (
        <RadioGroup
            value={selectedStatus}
            onValueChange={(status) => handleFilter(status as ActivityStatus | "all")}
            className="flex flex-wrap gap-x-4 gap-y-2 md:px-6 font-retro"
        >
            {["all", ...Object.values(ActivityStatus)].map(status => (
                <div className="flex items-center space-x-2" key={status}>
                    <RadioGroupItem
                        value={status}
                        id={status}
                    />
                    <Label htmlFor={status}>{status}</Label>
                </div>
            ))}
        </RadioGroup>
    )
}