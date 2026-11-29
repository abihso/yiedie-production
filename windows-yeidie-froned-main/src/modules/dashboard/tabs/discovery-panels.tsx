import {
  normalizeMediaUrl,
  type DiscoveryTopic,
  type Post,
  type Topic,
  type SuggestedPerson,
} from "../../../lib/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function TopicChoices({
  topics,
  selected,
  onChange,
  max,
  disabled = false,
}: {
  topics: Topic[];
  selected: string[];
  onChange: (slugs: string[]) => void;
  max: number;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {topics.map((topic) => (
        <button
          key={topic.slug}
          type="button"
          aria-pressed={selected.includes(topic.slug)}
          disabled={
            disabled ||
            (!selected.includes(topic.slug) && selected.length >= max)
          }
          onClick={() =>
            onChange(
              selected.includes(topic.slug)
                ? selected.filter((slug) => slug !== topic.slug)
                : [...selected, topic.slug],
            )
          }
          className={`rounded-full border px-3 py-1.5 text-xs disabled:opacity-50 ${selected.includes(topic.slug) ? "border-[#1900FF] bg-[#1900FF] text-white" : "border-gray-300 bg-white text-gray-700"}`}
        >
          {topic.title}
        </button>
      ))}
    </div>
  );
}

export function TopicCards({
  topics,
  onTopic,
  empty,
}: {
  topics: DiscoveryTopic[];
  onTopic: (topic: Topic) => void;
  empty: string;
}) {
  return topics.length ? (
    <div className="grid gap-3 sm:grid-cols-3">
      {topics.map((topic) => (
        <button
          type="button"
          key={topic.slug}
          onClick={() => onTopic(topic)}
          className="rounded-xl bg-[#F3F7FF] p-4 text-left hover:ring-2 hover:ring-[#1900FF]/30"
        >
          <h3 className="font-bold text-[#0A0332]">{topic.title}</h3>
          <p className="mt-2 text-xs text-gray-600">
            {topic.postCount} {topic.postCount === 1 ? "post" : "posts"}
            {topic.participants !== undefined &&
              ` · ${topic.participants} participants`}
          </p>
          {topic.reason && (
            <p className="mt-1 text-xs text-[#1900FF]">{topic.reason}</p>
          )}
        </button>
      ))}
    </div>
  ) : (
    <p className="rounded-xl bg-[#F8F9FC] p-4 text-sm text-gray-500">{empty}</p>
  );
}

export function DiscoveryPosts({
  posts,
  onTopic,
}: {
  posts: Post[];
  onTopic: (topic: Topic) => void;
}) {
  return posts.length ? (
    <div className="space-y-3">
      {posts.map((post) => (
        <article key={post.id} className="rounded-xl bg-[#F8F9FC] p-4">
          {post.reason && (
            <p className="mb-2 text-xs text-[#1900FF]">{post.reason}</p>
          )}
          <div className="flex items-center gap-2">
            <Avatar className="h-9 w-9">
              <AvatarImage
                src={normalizeMediaUrl(post.author.avatarUrl)}
                alt={post.author.fullName}
              />
              <AvatarFallback>
                {post.author.fullName.slice(0, 1)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-bold">{post.author.fullName}</p>
              <p className="text-xs text-gray-500">
                {new Date(post.createdAt).toLocaleString()}
              </p>
            </div>
          </div>
          <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm">
            {post.body}
          </p>
          {post.mediaUrl &&
            (post.mediaType === "video" ? (
              <video
                src={normalizeMediaUrl(post.mediaUrl)}
                controls
                preload="metadata"
                className="mt-3 max-h-72 rounded-lg"
              />
            ) : (
              <img
                src={normalizeMediaUrl(post.mediaUrl)}
                alt="Post attachment"
                loading="lazy"
                className="mt-3 max-h-72 rounded-lg object-contain"
              />
            ))}
          <div className="mt-2 flex flex-wrap gap-2">
            {post.topics?.map((topic) => (
              <button
                type="button"
                key={topic.slug}
                onClick={() => onTopic(topic)}
                className="text-xs text-[#1900FF] hover:underline"
              >
                #{topic.title}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            {post.likes ?? 0} likes · {post.comments?.length ?? 0} comments
          </p>
        </article>
      ))}
    </div>
  ) : (
    <p className="text-sm text-gray-500">
      No community posts yet. Share the first update.
    </p>
  );
}

export function SuggestedPeople({
  people,
  pending,
  onFollow,
}: {
  people: SuggestedPerson[];
  pending: string[];
  onFollow: (id: string, following: boolean) => void;
}) {
  return people.length ? (
    <div className="grid gap-3 sm:grid-cols-2">
      {people.map((person) => (
        <article
          key={person.id}
          className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F9FC] p-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="h-10 w-10 shrink-0">
              <AvatarImage
                src={normalizeMediaUrl(person.avatarUrl)}
                alt={person.fullName}
              />
              <AvatarFallback>{person.fullName.slice(0, 1)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{person.fullName}</p>
              <p className="text-xs text-gray-500">
                {person.role === "counsellor"
                  ? "Counsellor"
                  : "Community member"}
              </p>
              <p className="mt-1 text-xs text-[#1900FF]">{person.reason}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending.includes(person.id)}
            onClick={() => onFollow(person.id, Boolean(person.isFollowing))}
            className="shrink-0 rounded-full bg-[#1900FF] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {pending.includes(person.id) ? "Following…" : "Follow"}
          </button>
        </article>
      ))}
    </div>
  ) : (
    <p className="text-sm text-gray-500">No new people to suggest right now.</p>
  );
}
