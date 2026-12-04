'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Book, BookmarkIcon, ChevronRight, LucideIcon, MessagesSquare } from 'lucide-react';
import CompactBookmarkCard from './bookmark-card';
import { Bookmark } from '@/src/types/models';
import { useToast } from '@/src/hooks/use-toast';
import { Button } from '@/src/components/ui/button';

export default function Bookmarks({ initialProjectBookmarks, initialDiscussionBookmarks }: { initialProjectBookmarks: Bookmark[], initialDiscussionBookmarks: Bookmark[] }) {
    const [projectBookmarks, setProjectBookmarks] = useState(initialProjectBookmarks);
    const [discussionBookmarks, setDiscussionBookmarks] = useState(initialDiscussionBookmarks);
    const { toast } = useToast();
    const handleRemoveBookmark = (id: string, type: 'project' | 'discussion') => {
        if (type === 'project') {
            setProjectBookmarks((prev) => prev.filter(b => b.id !== id));
        } else {
            setDiscussionBookmarks((prev) => prev.filter(b => b.id !== id));
        }
        toast({
            description: "Bookmark removed successfully.",
            variant: "default",
        });
    }

    return (
        <div className="max-w-4xl mx-auto px-4 py-12 space-y-10 text-foreground">

            {/* Bookmarked Projects */}
            <section>
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-primary">
                    <Book className="w-5 h-5" /> Saved Projects
                </h2>

                {projectBookmarks.length ? (
                    <div className="space-y-3 h-80 overflow-y-auto">
                        {projectBookmarks.map((pb) => (
                            <CompactBookmarkCard
                                key={pb.id}
                                bookmarkId={pb.id}
                                itemId={pb.project.id!}
                                type="project"
                                title={pb.project.name}
                                description={pb.project.deleted_at ? "This project has been deleted !" : pb.project.short_description }
                                date={pb.created_at}
                                onRemove={() => handleRemoveBookmark(pb.id, 'project')}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon={Book}
                        title="No saved projects yet"
                        description="Bookmark projects you want to follow or contribute to later, and they will show up here."
                        ctaLabel="Browse projects"
                        ctaHref="/projects"
                    />
                )}

            </section>

            {/* Bookmarked Discussions */}
            <section>
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-primary">
                    <MessagesSquare className="w-5 h-5" /> Saved Discussions
                </h2>

                {discussionBookmarks.length ?
                    <div className="space-y-3 h-80 overflow-y-auto">
                        {discussionBookmarks.map((db) => (
                            <CompactBookmarkCard
                                key={db.id}
                                bookmarkId={db.id}
                                itemId={db.discussion.id!}
                                type="discussion"
                                title={db.discussion.title}
                                description={db.discussion.deleted_at ? "This discussion has been deleted !" : db.discussion.body}
                                date={db.created_at}
                                onRemove={() => handleRemoveBookmark(db.id, 'discussion')}
                            />
                        ))
                        }
                    </div> :
                    <EmptyState
                        icon={MessagesSquare}
                        title="No saved discussions yet"
                        description="Bookmark discussions you find interesting to keep track of the conversation."
                        ctaLabel="Browse discussions"
                        ctaHref="/discussions"
                    />}
            </section>
        </div>
    );
}

type EmptyStateProps = {
    icon: LucideIcon;
    title: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
};

function EmptyState({ icon: Icon, title, description, ctaLabel, ctaHref }: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center text-center gap-4 min-h-64 px-6 py-10 sm:px-10 border border-dashed border-border rounded-lg bg-muted/20">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-muted text-muted-foreground" aria-hidden="true">
                <Icon className="w-7 h-7" />
            </div>
            <div className="space-y-2 max-w-sm">
                <h3 className="text-base sm:text-lg font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground font-retro">{description}</p>
                <p className="text-xs text-muted-foreground font-retro flex flex-wrap items-center justify-center gap-1">
                    Look for the <BookmarkIcon className="w-3.5 h-3.5" aria-hidden="true" /><span className="sr-only">bookmark</span> icon to save items.
                </p>
            </div>
            <Button asChild variant="outline" className="gap-1 w-full sm:w-auto">
                <Link href={ctaHref}>
                    {ctaLabel} <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </Link>
            </Button>
        </div>
    );
}