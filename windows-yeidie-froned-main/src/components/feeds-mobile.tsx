import { Fragment, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@iconify/react";
import { Images } from "../assets/images";
import {
  normalizeMediaUrl,
  type FeedMode,
  type Topic,
  type User,
} from "../lib/api";

export type MobileFeedPost = {
  feedItemId?: string;
  repostedBy?: { id: string; fullName: string; avatarUrl?: string | null } | null;
  shareComment?: string;
  id: string;
  authorId: string;
  topics?: Topic[];
  authorName: string;
  authorAvatarUrl?: string | null;
  authorHandle: string;
  message: string;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  createdAt: string;
  originalCreatedAt?: string;
  likes: number;
  liked: boolean;
  comments: {
    id: string;
    authorName: string;
    authorAvatarUrl?: string | null;
    body: string;
    createdAt: string;
  }[];
  reposts: number;
  reposted: boolean;
  saved: boolean;
  saves: number;
};

export type SuggestedPerson = {
  id: string;
  name: string;
  avatarUrl?: string;
  role?: string;
  reason?: string;
};

type FeedsMobileProps = {
  posts: MobileFeedPost[];
  loadingPosts: boolean;
  hasMorePosts: boolean;
  loadingMorePosts: boolean;
  currentUser: User | null;
  feedMode: FeedMode;
  feedSearch: string;
  setFeedSearch: (value: string) => void;
  onModeChange: (mode: FeedMode) => void;
  onLoadMore: () => void;
  onLike: (postId: string) => void;
  onRepost: (postId: string) => void;
  onSave: (postId: string) => void;
  onShare: (postId: string) => void;
  expandedComments: Record<string, boolean>;
  onToggleComments: (postId: string) => void;
  commentDrafts: Record<string, string>;
  onCommentDraftChange: (postId: string, value: string) => void;
  onAddComment: (postId: string) => void;
  composerText: string;
  onComposerTextChange: (value: string) => void;
  composerMediaUrl: string;
  composerMediaType: "image" | "video" | null;
  onSelectMedia: (type: "image" | "video") => void;
  creatingPost: boolean;
  postError: string;
  onCreatePost: () => Promise<void>;
  suggestedPeople?: SuggestedPerson[];
  loadingSuggestions?: boolean;
  onFollowSuggestion?: (userId: string) => void | Promise<void>;
  onReportPost: (postId: string, reason: string) => void | Promise<void>;
  onBlockUser: (userId: string) => void | Promise<void>;
  onMuteUser: (userId: string) => void | Promise<void>;
  onRemoveSuggestion?: (userId: string) => void;
  topics?: Topic[];
  onTopicSelect?: (topic: Topic) => void;
  onDiscoverAll?: () => void;
  onContact?: () => void;
};

const formatCount = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(value);
};

const initials = (name?: string | null) =>
  name
    ?.split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";

const FeedsMobile = ({
  posts,
  loadingPosts,
  hasMorePosts,
  loadingMorePosts,
  currentUser,
  feedMode,
  feedSearch,
  setFeedSearch,
  onModeChange,
  onLoadMore,
  onLike,
  onRepost,
  onSave,
  onShare,
  expandedComments,
  onToggleComments,
  commentDrafts,
  onCommentDraftChange,
  onAddComment,
  composerText,
  onComposerTextChange,
  composerMediaUrl,
  composerMediaType,
  onSelectMedia,
  creatingPost,
  postError,
  onCreatePost,
  suggestedPeople = [],
  loadingSuggestions = false,
  onFollowSuggestion,
  onReportPost,
  onBlockUser,
  onMuteUser,
  onRemoveSuggestion,
  topics = [],
  onTopicSelect,
  onDiscoverAll,
  onContact,
}: FeedsMobileProps) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [openPostMenu, setOpenPostMenu] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [pendingSuggestionIds, setPendingSuggestionIds] = useState<string[]>(
    [],
  );
  const [suggestionsAfterPostId, setSuggestionsAfterPostId] = useState<
    string | null
  >(null);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<string[]>(
    [],
  );
  const [dismissedPostIds, setDismissedPostIds] = useState<string[]>([]);
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [sectionPositions, setSectionPositions] = useState([0, 0, 0]);
  const [showAllVideos, setShowAllVideos] = useState(false);
  const videosContainerRef = useRef<HTMLDivElement | null>(null);

  const dragStart = useRef<{
    pointerId: number;
    x: number;
    y: number;
    left: number;
    top: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const dragged = useRef(false);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const visiblePosts = posts.filter((post) => !dismissedPostIds.includes(post.id));
  const uniquePosts = Array.from(
    new Map(visiblePosts.map((post) => [post.id, post])).values(),
  );
  const mediaPosts = uniquePosts.filter((post) => post.mediaUrl);
  const videoPosts = uniquePosts.filter(
    (post) => post.mediaType === "video" && post.mediaUrl,
  );

  const visibleSuggestions = suggestedPeople.filter(
    (person) => !dismissedSuggestions.includes(person.id),
  );

  useEffect(() => {
    if (!activeVideoUrl) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveVideoUrl(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [activeVideoUrl]);

  useEffect(() => {
    if (submittingPost && postError) {
      setSubmittingPost(false);
    } else if (
      submittingPost &&
      !creatingPost &&
      !composerText &&
      !composerMediaUrl
    ) {
      setComposerOpen(false);
      setSubmittingPost(false);
    }
  }, [composerMediaUrl, composerText, creatingPost, postError, submittingPost]);

  useEffect(() => {
    if (!openPostMenu) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-post-menu-root]")) {
        setOpenPostMenu(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [openPostMenu]);

  useEffect(() => {
    if (posts.length === 0) {
      setSuggestionsAfterPostId(null);
      return;
    }
    const firstIndex = Math.min(1, posts.length - 1);
    const randomIndex =
      firstIndex + Math.floor(Math.random() * (posts.length - firstIndex));
    setSuggestionsAfterPostId(posts[randomIndex].id);
  }, [feedMode, feedSearch, posts[0]?.id]);

  useEffect(() => {
    const lastPosition = uniquePosts.length;
    setSectionPositions([
      Math.floor(Math.random() * (lastPosition + 1)),
      Math.floor(Math.random() * (lastPosition + 1)),
      Math.floor(Math.random() * (lastPosition + 1)),
    ]);
  }, [feedMode, feedSearch, uniquePosts.length, uniquePosts[0]?.id]);

  useEffect(() => {
    const container = videosContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            void video.play().catch(() => undefined);
          } else {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.6, 1] },
    );

    container.querySelectorAll("video").forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  }, [showAllVideos, videoPosts.length, sectionPositions]);

  const discoverSection = (
    <section className="mt-5" aria-labelledby="mobile-discover-title">
      <div className="flex items-end justify-between">
        <h2 id="mobile-discover-title" className="font-extrabold">Discover</h2>
        <button type="button" onClick={onDiscoverAll} className="text-[10px] font-extrabold text-[#000057] hover:underline">
          See all
        </button>
      </div>
      <div className="scrollbar-none mt-2 flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
        {topics.slice(0, 8).map((topic) => (
          <button
            key={topic.slug}
            type="button"
            onClick={() => onTopicSelect?.(topic)}
            className="shrink-0 rounded-full border border-[#ACA9FF] bg-[#aca9ff1e] px-4 py-2 text-[10px] font-bold text-[#000057] hover:bg-[#aca9ff55]"
          >
            {topic.title}
          </button>
        ))}
        {topics.length === 0 && <p className="text-xs text-slate-500">Topics will appear here when available.</p>}
      </div>
    </section>
  );

  const adSection = (
    <section className="mt-5" aria-label="Relationship support">
      <p className="font-extrabold">Ad</p>
      <div className="relative">
        <img src={Images[5]} alt="Relationship support" className="mt-2 h-40 w-full rounded-2xl object-cover" />
        <div className="absolute top-10 pl-2">
          <p className="font-extrabold text-white">Help shape your <br /> relationship</p>
          <button type="button" onClick={onContact} className="mt-2 rounded-full bg-[#FEAD01] px-4 py-2 text-xs font-bold text-white hover:bg-[#e6a500]">
            Contact us
          </button>
        </div>
      </div>
    </section>
  );

  const videosSection = (
    <section className="mt-5" aria-labelledby="mobile-videos-title">
      <div className="flex items-end justify-between">
        <h2 id="mobile-videos-title" className="font-extrabold">Videos</h2>
        {videoPosts.length > 4 && (
          <button type="button" onClick={() => setShowAllVideos((value) => !value)} className="text-[10px] font-extrabold text-[#000057] hover:underline">
            {showAllVideos ? "Show less" : "See all"}
          </button>
        )}
      </div>
      {videoPosts.length ? (
        <div ref={videosContainerRef} className="scrollbar-none mt-2 flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {(showAllVideos ? videoPosts : videoPosts.slice(0, 4)).map((post) => (
            <a key={post.feedItemId ?? post.id} href={`#${post.repostedBy ? `feed-${encodeURIComponent(post.feedItemId ?? post.id)}` : `post-${encodeURIComponent(post.id)}`}`} onClick={(event) => { event.preventDefault(); setActiveVideoUrl(normalizeMediaUrl(post.mediaUrl) ?? post.mediaUrl ?? null); }} className="relative h-45 w-30 shrink-0 overflow-hidden rounded-2xl border">
              <video src={post.mediaUrl} muted playsInline loop preload="metadata" aria-label={`Video by ${post.authorName}`} className="h-full w-full rounded-2xl object-cover" />
              <Icon icon="bi:play-circle-fill" className="pointer-events-none absolute top-1/2 left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-lg" />
            </a>
          ))}
        </div>
      ) : <p className="mt-2 rounded-xl border border-dashed p-3 text-xs text-slate-500">No videos in this feed yet.</p>}
    </section>
  );

  const peopleSuggestionsSection = (
    <section className="mt-5" aria-labelledby="mobile-people-suggestions-title">
      <h2
        id="mobile-people-suggestions-title"
        className="text-lg font-bold text-[#000057]"
      >
        People you may know
      </h2>
      {loadingSuggestions ? (
        <div role="status" aria-label="Loading people you may know" className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {[0, 1, 2].map((item) => (
            <div key={item} className="w-36 shrink-0 rounded-2xl border bg-white p-3">
              <Skeleton className="mx-auto h-16 w-16 rounded-full" />
              <Skeleton className="mx-auto mt-3 h-3 w-24" />
              <Skeleton className="mx-auto mt-2 h-2.5 w-16" />
              <Skeleton className="mt-4 h-8 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : visibleSuggestions.length > 0 ? (
        <div className="scrollbar-none mt-3 flex gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {visibleSuggestions.map((person) => {
            const isPending = pendingSuggestionIds.includes(person.id);
            return (
              <article
                key={person.id}
                className="relative h-50 w-35 shrink-0 overflow-hidden rounded-xl border"
              >
                <img
                  src={normalizeMediaUrl(person.avatarUrl) || Images[4]}
                  alt={`${person.name} profile picture`}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = Images[4];
                  }}
                  className="h-full w-full object-cover"
                />
                <div className="absolute right-0 bottom-0 left-0 flex flex-col gap-2 rounded-b-xl bg-linear-to-t from-black/85 via-black/65 to-transparent p-2 pt-8 text-[10px]">
                  <div className="min-w-0 text-center text-white">
                    <p className="truncate font-bold">{person.name}</p>
                    <p className="truncate opacity-80">
                      {person.role === "counsellor"
                        ? "Counsellor"
                        : person.reason || "Community member"}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={async () => {
                        if (!onFollowSuggestion || isPending) return;
                        setPendingSuggestionIds((previous) => [...previous, person.id]);
                        try {
                          await onFollowSuggestion(person.id);
                        } finally {
                          setPendingSuggestionIds((previous) =>
                            previous.filter((id) => id !== person.id),
                          );
                        }
                      }}
                      className="rounded-md bg-[#000057] px-2 py-1 font-bold text-white disabled:cursor-wait disabled:opacity-60"
                    >
                      {isPending ? "Following…" : "Follow"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedSuggestions((previous) => [...previous, person.id]);
                        onRemoveSuggestion?.(person.id);
                      }}
                      className="flex items-center gap-1 rounded-md bg-[#CACACA] px-2 py-1 font-bold text-[#01032D]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="mt-3 rounded-2xl border border-dashed border-[#d8d8e5] p-4 text-center text-sm text-slate-500">
          No new people to suggest right now.
        </p>
      )}
    </section>
  );

  return (
    <div className="px-3 py-4">
      <div className="relative flex items-center justify-center">
        <p className="text-2xl font-extrabold text-[#000057]">Yiedie</p>
        <Icon
          icon="majesticons:chevron-down-line"
          className="-mb-2 h-6 w-6 font-extrabold text-[#000057]"
        />
        <Avatar className="absolute left-3 h-10 w-10 rounded-full border bg-[#000057]">
          <AvatarImage src={normalizeMediaUrl(currentUser?.avatarUrl)} />
          <AvatarFallback>{initials(currentUser?.fullName)}</AvatarFallback>
        </Avatar>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-2 rounded-2xl border border-white/45 bg-white/30 p-1 shadow-sm backdrop-blur-xl backdrop-saturate-150">
          <button
            type="button"
            aria-pressed={feedMode === "for-you"}
            onClick={() => onModeChange("for-you")}
            className={`rounded-2xl px-5 py-2 text-sm font-light backdrop-blur-md ${
              feedMode === "for-you"
                ? "bg-[#000057]/60 text-white shadow-sm"
                : "bg-white/15 text-[#000057]"
            }`}
          >
            For You
          </button>
          <button
            type="button"
            aria-pressed={feedMode === "latest"}
            onClick={() => onModeChange("latest")}
            className={`rounded-2xl px-5 py-2 text-sm font-light backdrop-blur-md ${
              feedMode === "latest"
                ? "bg-[#000057]/60 text-white shadow-sm"
                : "bg-white/15 text-[#000057]"
            }`}
          >
            Trending
          </button>
        </div>

        <div>
          {searchOpen ? (
            <input
              autoFocus
              value={feedSearch}
              onChange={(event) => setFeedSearch(event.target.value)}
              onBlur={() => {
                if (!feedSearch) setSearchOpen(false);
              }}
              placeholder="Search"
              className="w-32 rounded-lg border px-2 py-1 text-xs"
            />
          ) : (
            <button
              type="button"
              aria-label="Search feed"
              onClick={() => setSearchOpen(true)}
            >
              <Icon
                icon="akar-icons:search"
                className="h-6 w-6 font-extrabold text-[#000057]"
              />
            </button>
          )}
        </div>
      </div>

      {posts.length > 0 && (
        <div className="scrollbar-none mt-4 flex w-full min-w-0 items-start gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {uniquePosts.slice(0, 2).map((post, index) => (
            <div
              key={post.feedItemId ?? post.id}
              className={`${
                index % 2 ? "bg-[#FF9001]" : "bg-[#000057]"
              } flex w-[80%] shrink-0 items-center gap-2 rounded-3xl p-2`}
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarImage src={normalizeMediaUrl(post.authorAvatarUrl)} />
                <AvatarFallback>{initials(post.authorName)}</AvatarFallback>
              </Avatar>
              <p className="truncate text-sm font-light text-white">
                {post.message}
              </p>
              <p className="shrink-0 text-sm font-bold text-[#FF9001]">
                +{formatCount(post.likes)}
              </p>
            </div>
          ))}
        </div>
      )}

      {mediaPosts.length > 0 && (
        <div className="scrollbar-none mt-3 flex w-full min-w-0 items-start gap-3 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden">
          {mediaPosts.map((post) => {
            const postAnchorId = `post-${encodeURIComponent(post.id)}`;
            return (
              <a
                key={post.feedItemId ?? post.id}
                href={`#${postAnchorId}`}
                onClick={post.mediaType === "video" ? (event) => {
                  event.preventDefault();
                  setActiveVideoUrl(normalizeMediaUrl(post.mediaUrl) ?? post.mediaUrl ?? null);
                } : undefined}
                className="relative h-45 w-35 shrink-0 overflow-hidden rounded-2xl border border-[#ACA9FF]"
              >
                {post.mediaType === "video" ? (
                  <video
                    src={post.mediaUrl}
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={post.mediaUrl}
                    alt={`Post by ${post.authorName}`}
                    className="h-full w-full object-cover"
                  />
                )}
                {post.mediaType === "video" && (
                  <Icon icon="bi:play-circle-fill" className="pointer-events-none absolute top-1/2 left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-lg" />
                )}
                <div className="absolute top-1 left-1 z-10 h-10 w-10 rounded-full">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarImage
                      src={normalizeMediaUrl(post.authorAvatarUrl)}
                    />
                    <AvatarFallback>{initials(post.authorName)}</AvatarFallback>
                  </Avatar>
                </div>
                <p
                  title={post.authorHandle}
                  className="absolute right-2 bottom-2 left-2 z-10 overflow-hidden rounded-2xl bg-[#e0e0ed72] px-2 py-1 text-center text-xs font-extrabold text-ellipsis whitespace-nowrap"
                >
                  {post.authorHandle}
                </p>
              </a>
            );
          })}
        </div>
      )}

      {loadingPosts && posts.length === 0 ? (
        <div role="status" aria-label="Loading feed" className="mt-5 space-y-4">
          {[0, 1].map((item) => (
            <div key={item} className="min-h-70 rounded-2xl border p-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-36 max-w-full" />
                  <Skeleton className="h-2.5 w-20" />
                </div>
              </div>
              <div className="mt-3 ml-12 space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
                <Skeleton className="mt-3 h-40 w-full rounded-2xl" />
                <div className="flex justify-between pt-2">
                  {[0, 1, 2, 3, 4].map((action) => (
                    <Skeleton key={action} className="h-5 w-9 rounded-full" />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <p className="mt-5 rounded-2xl border p-5 text-center text-sm text-slate-500">
          {feedSearch ? "No posts match your search." : "No posts yet."}
        </p>
      ) : (
        <>
        {visiblePosts.map((post, index) => {
          const postAnchorId = post.repostedBy
            ? `feed-${encodeURIComponent(post.feedItemId ?? post.id)}`
            : `post-${encodeURIComponent(post.id)}`;
          return (
            <Fragment key={post.feedItemId ?? post.id}>
              {sectionPositions[0] === index && discoverSection}
              {sectionPositions[1] === index && adSection}
              {sectionPositions[2] === index && videosSection}
              <div
                id={postAnchorId}
                className="mt-5 min-h-70 scroll-mt-4 rounded-2xl border p-2"
              >
                {post.repostedBy && (
                  <div className="mb-2 flex items-center gap-2 px-2 text-xs font-semibold text-slate-600">
                    <Avatar className="h-7 w-7">
                      <AvatarImage
                        src={normalizeMediaUrl(post.repostedBy.avatarUrl)}
                        alt={`${post.repostedBy.fullName} profile picture`}
                      />
                      <AvatarFallback>
                        {initials(post.repostedBy.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <Icon icon="hugeicons:repost" className="h-4 w-4" />
                    <span>
                      {post.repostedBy.fullName} reposted · {post.createdAt}
                    </span>
                  </div>
                )}
                {post.shareComment && (
                  <p className="mb-2 px-2 text-sm whitespace-pre-wrap">
                    {post.shareComment}
                  </p>
                )}
                <div
                  className={
                    post.repostedBy
                      ? "mt-2 rounded-xl border border-slate-200 bg-white p-2"
                      : ""
                  }
                >
                  <div className="flex items-center justify-between">
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar className="h-10 w-10 shrink-0">
                        <AvatarImage
                          src={normalizeMediaUrl(post.authorAvatarUrl)}
                        />
                        <AvatarFallback>
                          {initials(post.authorName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-xs">
                          {post.authorName}{" "}
                          <span className="text-[#FF9001]">
                            {post.repostedBy
                              ? (post.originalCreatedAt ?? post.createdAt)
                              : post.createdAt}
                          </span>
                        </p>
                        <p className="text-xs">{post.authorHandle}</p>
                      </div>
                    </div>
                    <div className="relative" data-post-menu-root>
                      <button
                        type="button"
                        aria-label="Post actions"
                        onClick={() =>
                          setOpenPostMenu((current) =>
                            current === post.id ? null : post.id,
                          )
                        }
                      >
                        <Icon
                          icon="bi:three-dots"
                          className="h-6 w-6 font-extrabold text-[#000057]"
                        />
                      </button>
                      {openPostMenu === post.id && (
                        <div className="absolute right-0 z-10 mt-1 flex min-w-45 flex-col rounded-xl border border-white/50 bg-white/35 p-1 shadow-xl backdrop-blur-xl backdrop-saturate-150">
                          <button
                            type="button"
                            disabled={post.authorId === currentUser?.id}
                            onClick={() => {
                              setOpenPostMenu(null);
                              void onFollowSuggestion?.(post.authorId);
                            }}
                            className="flex w-full min-w-0 items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Icon
                              icon="simple-line-icons:user-follow"
                              className="h-4 w-4 font-extrabold"
                            />
                            <span className="shrink-0 whitespace-nowrap">Follow</span>
                            <span className="min-w-0 flex-1 truncate whitespace-nowrap">
                              {post.authorHandle}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenPostMenu(null);
                              onSave(post.id);
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:bookmark" className="h-4 w-4 shrink-0" />
                            {post.saved ? "Remove saved" : "Save post"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenPostMenu(null);
                              onShare(post.id);
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:share" className="h-4 w-4 shrink-0" />
                            Share post
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenPostMenu(null);
                              setDismissedPostIds((current) =>
                                current.includes(post.id)
                                  ? current
                                  : [...current, post.id],
                              );
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:dash-circle" className="h-4 w-4 shrink-0" />
                            Remove from list
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenPostMenu(null);
                              setReportingPostId(post.id);
                              setReportReason("");
                              setReportDetails("");
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:flag" className="h-4 w-4 shrink-0" />
                            Report content/post
                          </button>
                          <button
                            type="button"
                            disabled={post.authorId === currentUser?.id}
                            onClick={() => {
                              setOpenPostMenu(null);
                              void onBlockUser(post.authorId);
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:person-slash" className="h-4 w-4 shrink-0" />
                            <span className="shrink-0">Block</span>
                            <span className="min-w-0 truncate">{post.authorHandle}</span>
                          </button>
                          <button
                            type="button"
                            disabled={post.authorId === currentUser?.id}
                            onClick={() => {
                              setOpenPostMenu(null);
                              void onMuteUser(post.authorId);
                            }}
                            className="flex items-center gap-1 rounded-lg px-3 py-2 text-left text-xs text-[#000057] hover:bg-[#f2f2f2]"
                          >
                            <Icon icon="bi:volume-mute" className="h-4 w-4 shrink-0" />
                            <span className="shrink-0">Mute</span>
                            <span className="min-w-0 truncate">{post.authorHandle}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 ml-12">
                    {post.topics && post.topics.length > 0 && (
                      <p className="mb-1 text-xs text-[#000057]">
                        {post.topics
                          .map((topic) => `#${topic.title}`)
                          .join(" ")}
                      </p>
                    )}
                    <p className="text-xs font-light whitespace-pre-wrap">
                      {post.message}
                    </p>
                    {post.mediaUrl && post.mediaType === "video" ? (
                      <button
                        type="button"
                        aria-label={`Watch video by ${post.authorName}`}
                        onClick={() => setActiveVideoUrl(normalizeMediaUrl(post.mediaUrl) ?? post.mediaUrl ?? null)}
                        className="relative mt-2 block h-40 w-full overflow-hidden rounded-2xl bg-black"
                      >
                        <video src={post.mediaUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                        <Icon icon="bi:play-circle-fill" className="pointer-events-none absolute top-1/2 left-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-lg" />
                      </button>
                    ) : post.mediaUrl ? (
                      <img
                        src={post.mediaUrl}
                        alt="Post media"
                        className="mt-2 h-40 w-full rounded-2xl object-cover"
                      />
                    ) : null}

                    <div className="mt-2 flex items-center justify-between py-3 pr-5">
                      <button
                        type="button"
                        aria-label={post.liked ? "Unlike post" : "Like post"}
                        aria-pressed={post.liked}
                        onClick={() => onLike(post.id)}
                        className={`flex items-center gap-1 ${
                          post.liked ? "text-red-500" : "text-[#757575]"
                        }`}
                      >
                        <Icon
                          icon="flat-color-icons:like"
                          className="h-5 w-5 font-bold"
                        />
                        <p className="text-[10px] font-bold">
                          {formatCount(post.likes)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-expanded={Boolean(expandedComments[post.id])}
                        onClick={() => onToggleComments(post.id)}
                        className="flex items-center gap-1 text-[#757575]"
                      >
                        <Icon
                          icon="iconamoon:comment"
                          className="h-5 w-5 font-bold"
                        />
                        <p className="text-[10px] font-bold">
                          {formatCount(post.comments.length)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={post.reposted ? "Undo repost" : "Repost"}
                        aria-pressed={post.reposted}
                        onClick={() => onRepost(post.id)}
                        className={`flex items-center gap-1 ${
                          post.reposted ? "text-green-600" : "text-[#757575]"
                        }`}
                      >
                        <Icon
                          icon="hugeicons:repost"
                          className="h-5 w-5 font-bold"
                        />
                        <p className="text-[10px] font-bold">
                          {formatCount(post.reposts)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={
                          post.saved ? "Remove saved post" : "Save post"
                        }
                        aria-pressed={post.saved}
                        onClick={() => onSave(post.id)}
                        className={`flex items-center gap-1 ${
                          post.saved ? "text-amber-500" : "text-[#757575]"
                        }`}
                      >
                        <Icon
                          icon="reicon:save-add"
                          className="h-5 w-5 font-bold"
                        />
                        <p className="text-[10px] font-bold">
                          {formatCount(post.saves)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label="Share post"
                        onClick={() => onShare(post.id)}
                        className="flex items-center gap-1 text-[#757575]"
                      >
                        <Icon
                          icon="basil:share-outline"
                          className="h-5 w-5 font-bold"
                        />
                        <p className="text-[10px] font-bold">Share</p>
                      </button>
                    </div>

                    {expandedComments[post.id] && (
                      <div className="space-y-2 border-t pt-2">
                        {post.comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="flex items-start gap-2"
                          >
                            <Avatar className="h-7 w-7 shrink-0">
                              <AvatarImage
                                src={normalizeMediaUrl(comment.authorAvatarUrl)}
                              />
                              <AvatarFallback className="text-[9px]">
                                {initials(comment.authorName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold">
                                {comment.authorName}
                              </p>
                              <p className="text-xs wrap-break-word whitespace-pre-wrap">
                                {comment.body}
                              </p>
                            </div>
                          </div>
                        ))}
                        {post.comments.length === 0 && (
                          <p className="text-xs text-slate-500">
                            No comments yet.
                          </p>
                        )}
                        <form
                          className="flex gap-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            onAddComment(post.id);
                          }}
                        >
                          <input
                            value={commentDrafts[post.id] ?? ""}
                            onChange={(event) =>
                              onCommentDraftChange(post.id, event.target.value)
                            }
                            placeholder="Write a comment"
                            className="h-9 min-w-0 flex-1 rounded-2xl bg-[#f2f2f2] px-3 text-xs outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!commentDrafts[post.id]?.trim()}
                            className="rounded-2xl bg-[#000057] px-3 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Post
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {post.id === suggestionsAfterPostId && peopleSuggestionsSection}
            </Fragment>
          );
        })
        }
        {sectionPositions[0] === posts.length && discoverSection}
        {sectionPositions[1] === posts.length && adSection}
        {sectionPositions[2] === posts.length && videosSection}
        </>
      )}

      {hasMorePosts && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loadingMorePosts}
          className="mt-4 w-full rounded-full border border-[#000057] px-5 py-2 text-sm font-bold text-[#000057] disabled:opacity-60"
        >
          {loadingMorePosts ? "Loading posts…" : "Load more posts"}
        </button>
      )}

      <button
        ref={fabRef}
        type="button"
        aria-label="Add a post"
        onPointerDown={(event) => {
          if (!fabRef.current) return;
          const rect = fabRef.current.getBoundingClientRect();
          dragStart.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            left: rect.left - dragOffset.x,
            top: rect.top - dragOffset.y,
            offsetX: dragOffset.x,
            offsetY: dragOffset.y,
          };
          dragged.current = false;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = dragStart.current;
          if (!start || start.pointerId !== event.pointerId) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) + Math.abs(dy) > 5) dragged.current = true;
          const left = Math.max(
            8,
            Math.min(window.innerWidth - 64, start.left + start.offsetX + dx),
          );
          const top = Math.max(
            8,
            Math.min(window.innerHeight - 64, start.top + start.offsetY + dy),
          );
          setDragOffset({ x: left - start.left, y: top - start.top });
        }}
        onPointerUp={(event) => {
          if (dragStart.current?.pointerId === event.pointerId) {
            dragStart.current = null;
          }
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          window.setTimeout(() => {
            dragged.current = false;
          }, 250);
        }}
        onPointerCancel={() => {
          dragStart.current = null;
        }}
        onClick={() => {
          if (dragged.current) return;
          setComposerOpen(true);
        }}
        style={{
          transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
          touchAction: "none",
        }}
        className="fixed right-4 bottom-24 z-50 flex h-14 items-center gap-2 rounded-full bg-[#000057]/85 px-5 text-sm font-semibold text-white shadow-xl backdrop-blur-xl"
      >
        <Icon icon="akar-icons:plus" className="h-5 w-5" />
      </button>

      {composerOpen && (
        <div
          className="fixed inset-0 z-70 flex items-end justify-center bg-black/35 p-3 pb-24 backdrop-blur-sm"
          onClick={() => setComposerOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-feed-composer-title"
            className="w-full max-w-lg rounded-3xl border border-white/70 bg-white/80 p-4 shadow-2xl backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
            onSubmit={async (event) => {
              event.preventDefault();
              if (creatingPost || (!composerText.trim() && !composerMediaUrl)) {
                return;
              }
              setSubmittingPost(true);
              await onCreatePost();
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="mobile-feed-composer-title"
                className="font-bold text-[#000057]"
              >
                Create a post
              </h2>
              <button
                type="button"
                aria-label="Close post composer"
                onClick={() => setComposerOpen(false)}
                className="rounded-full px-2 py-1 text-lg text-slate-600"
              >
                ×
              </button>
            </div>
            <textarea
              autoFocus
              value={composerText}
              onChange={(event) => onComposerTextChange(event.target.value)}
              placeholder="Share something with the community"
              rows={4}
              className="w-full resize-none rounded-2xl border border-[#d8d8e5] bg-white/70 p-3 text-sm outline-none focus:ring-2 focus:ring-[#000057]/25"
            />
            {composerMediaUrl && (
              <div className="mt-3 overflow-hidden rounded-xl">
                {composerMediaType === "video" ? (
                  <video
                    src={composerMediaUrl}
                    controls
                    className="max-h-48 w-full rounded-xl object-contain"
                  />
                ) : (
                  <img
                    src={composerMediaUrl}
                    alt="Post media preview"
                    className="max-h-48 w-full rounded-xl object-contain"
                  />
                )}
              </div>
            )}
            {postError && (
              <p role="alert" className="mt-2 text-sm text-rose-700">
                {postError}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => onSelectMedia("image")}
                  className="text-xs font-semibold text-[#000057]"
                >
                  Add image
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMedia("video")}
                  className="text-xs font-semibold text-[#000057]"
                >
                  Add video
                </button>
              </div>
              <button
                type="submit"
                disabled={
                  creatingPost || (!composerText.trim() && !composerMediaUrl)
                }
                className="rounded-full bg-[#000057] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {creatingPost ? "Posting…" : "Post"}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeVideoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setActiveVideoUrl(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Video player"
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl bg-black shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close video"
              onClick={() => setActiveVideoUrl(null)}
              className="absolute top-3 right-3 z-10 rounded-full bg-black/60 px-3 py-2 text-xl font-bold text-white hover:bg-black/80"
            >
              ×
            </button>
            <video
              src={activeVideoUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[85vh] w-full bg-black object-contain"
            />
          </section>
        </div>
      )}

      {reportingPostId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !reportSubmitting) {
              setReportingPostId(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-post-title"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <h2 id="report-post-title" className="text-lg font-bold text-[#000057]">
              Report post
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Choose the reason that best describes the problem.
            </p>
            <div className="mt-4 space-y-2">
              {[
                "Spam",
                "Harassment or bullying",
                "Hate speech",
                "Violence or dangerous content",
                "Sexual content",
                "False information",
                "Something else",
              ].map((reason) => (
                <label key={reason} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  <input
                    type="radio"
                    name="post-report-reason"
                    value={reason}
                    checked={reportReason === reason}
                    onChange={() => setReportReason(reason)}
                  />
                  {reason}
                </label>
              ))}
            </div>
            <label htmlFor="report-post-details" className="mt-3 block text-sm font-semibold text-[#000057]">
              Add details (optional)
            </label>
            <textarea
              id="report-post-details"
              maxLength={800}
              value={reportDetails}
              onChange={(event) => setReportDetails(event.target.value)}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-sm outline-none focus:border-[#000057]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={reportSubmitting}
                onClick={() => setReportingPostId(null)}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reportReason || reportSubmitting}
                onClick={async () => {
                  if (!reportingPostId || !reportReason || reportSubmitting) return;
                  setReportSubmitting(true);
                  try {
                    const reason = reportDetails.trim()
                      ? `${reportReason}: ${reportDetails.trim()}`
                      : reportReason;
                    await onReportPost(reportingPostId, reason);
                    setReportingPostId(null);
                  } finally {
                    setReportSubmitting(false);
                  }
                }}
                className="rounded-lg bg-[#000057] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {reportSubmitting ? "Submitting…" : "Submit report"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default FeedsMobile;
