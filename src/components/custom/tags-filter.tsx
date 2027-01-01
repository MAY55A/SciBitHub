'use client'

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Button } from "../ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../ui/command";
import { Filter, Plus } from "lucide-react";
import { Badge } from "../ui/badge";
import { createClient } from "@/src/utils/supabase/client";

export function TagsFilter({ for: filterType }: { for: 'discussions' | 'projects' }) {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const { replace } = useRouter();
    const [, startTransition] = useTransition();
    const params = new URLSearchParams(searchParams);
    const tagsParam = params.get('tags');
    const currentTags = tagsParam?.split(',') || [];
    const [allTags, setAllTags] = useState<string[]>([]);
    const [selectedTags, setSelectedTags] = useState<string[]>(currentTags);
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState("");
    const [prevTagsParam, setPrevTagsParam] = useState(tagsParam);

    // Reset the selected tags when the URL changes without reloading the page
    if (tagsParam !== prevTagsParam) {
        setPrevTagsParam(tagsParam);
        setSelectedTags(currentTags);
    }

    useEffect(() => {
        const fetchTags = async () => {
            const supabase = createClient();
            const functionName = filterType === "discussions" ? "get_all_discussions_tags" : "get_all_projects_tags";
            const { data, error } = await supabase.rpc(functionName);
            if (error) {
                console.error("Error fetching tags:", error);
                setAllTags([]);
            } else {
                setAllTags(data);
            }
        };

        fetchTags();
    }, [filterType]);


    const applyFilter = (tags: string[]) => {
        params.set('page', '1');
        if (tags && tags.length > 0) {
            params.set('tags', tags.join(','));
        } else {
            params.delete('tags');
        }
        startTransition(() => {
            replace(`${pathname}?${params.toString()}`, { scroll: false });
        });
    };

    const onSelectTag = (tag: string) => {
        if (!selectedTags.includes(tag)) {
            setSelectedTags([...selectedTags, tag]);
        };
    }

    const removeTag = (tag: string) => {
        setSelectedTags(selectedTags.filter(t => t !== tag));
    }

    const clearAll = () => {
        applyFilter([]);
        setSelectedTags([]);
    };

    return (
        <div className="w-full flex flex-wrap items-center justify-between gap-4 border p-4 sm:p-8 my-4 sm:my-8 rounded-2xl" title="Filter by tags">
            <Filter className="text-primary" size={18} />
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        variant="secondary"
                        role="combobox"
                        size="sm"
                        aria-expanded={open}
                        className=" justify-between rounded-full"
                    >
                        {"Add Tag"}
                        <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0 font-retro">
                    <Command>
                        <CommandInput
                            placeholder="Start typing to search..."
                            value={value}
                            onValueChange={(val) => setValue(val.toLowerCase())}
                        />
                        <CommandList>
                            {value.length > 2 &&
                                <>
                                    <CommandEmpty>No tags found.</CommandEmpty>
                                    <CommandGroup>
                                        {allTags.filter(t => t.toLowerCase().includes(value)).map((tag) => (
                                            <CommandItem
                                                key={tag}
                                                value={tag}
                                                onSelect={() => {
                                                    onSelectTag(tag);
                                                    setValue("");
                                                    setOpen(false);
                                                }}
                                            >
                                                {tag}
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </>
                            }
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
            <div className="flex-1 min-w-40 flex flex-wrap gap-2 font-retro">
                {selectedTags.length ?
                    selectedTags.map((tag) => (
                        <Badge
                            variant="outline"
                            key={tag}
                            className="rounded-fully p-2 font-semibold border border-primary text-muted-foreground hover:text-primary"
                        >
                            {tag}
                            <Button variant="ghost" size="sm" onClick={() => removeTag(tag)} className="text-xs hover:text-destructive w-4 h-4 ml-2 ">
                                ✕
                            </Button>
                        </Badge>

                    )) :
                    <span className="text-muted-foreground text-sm">Select tags to filter with</span>
                }
            </div>

            <div className="flex flex-wrap gap-2 ml-auto">
                <Button
                    variant="default"
                    size="sm"
                    onClick={() => applyFilter(selectedTags)}
                    className="text-xs rounded-xl"
                    disabled={!selectedTags.length}
                >
                    Apply Filter
                </Button>
                <Button
                    variant="secondary"
                    size="sm"
                    onClick={clearAll}
                    className="text-xs rounded-xl"
                    disabled={!currentTags.length}
                >
                    Clear Filter
                </Button>
            </div>
        </div>
    )
}