import type { ReactNode } from "react";

import { AuthorAvatar } from "@/components/blog/AuthorAvatar";
import { CalendarIcon, ClockIcon } from "@/components/blog/PostIcons";
import type { Post } from "@/data/posts";
import { site } from "@/data/site";
import { getPostArticle } from "@/lib/articleSources";
import { formatPostDate } from "@/lib/posts";

type PostAuthorProps = {
  post: Post;
  showDate?: boolean;
};

function Detail({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted">
      {icon}
      {children}
    </span>
  );
}

export function PostAuthor({ post, showDate = false }: PostAuthorProps) {
  const updated = post.updatedAt && post.updatedAt !== post.date ? post.updatedAt : null;
  const icon = "size-3.5 shrink-0";

  return (
    <p className="flex items-center gap-3 text-p3">
      <AuthorAvatar className="size-10 md:size-8" />
      <span className="flex min-w-0 flex-col gap-0.5 md:flex-row md:flex-wrap md:items-center md:gap-x-4 md:gap-y-1">
        <span className="font-medium">{site.name}</span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {showDate && (
            <Detail icon={<CalendarIcon aria-hidden="true" className={icon} />}>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              {updated && (
                <span>
                  , updated <time dateTime={updated}>{formatPostDate(updated)}</time>
                </span>
              )}
            </Detail>
          )}
          <Detail icon={<ClockIcon aria-hidden="true" className={icon} />}>
            {getPostArticle(post).readMinutes} min read
          </Detail>
        </span>
      </span>
    </p>
  );
}
