import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@iconify/react";
import { normalizeMediaUrl, type FeedMode, type Topic, type User } from "../lib/api";

export type MobileFeedPost = {
  id: string;
  topics?: Topic[];
  authorName: string;
  authorAvatarUrl?: string | null;
  authorHandle: string;
  message: string;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  createdAt: string;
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
}: FeedsMobileProps) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [openPostMenu, setOpenPostMenu] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragStart = useRef<{ pointerId: number; x: number; y: number; left: number; top: number; offsetX: number; offsetY: number } | null>(null);
  const dragged = useRef(false);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const mediaPosts = posts.filter((post) => post.mediaUrl);

  useEffect(() => {
    if (submittingPost && postError) {
      setSubmittingPost(false);
    } else if (submittingPost && !creatingPost && !composerText && !composerMediaUrl) {
      setComposerOpen(false);
      setSubmittingPost(false);
    }
  }, [composerMediaUrl, composerText, creatingPost, postError, submittingPost]);

  return (
    <div className="px-3 py-4">
      <div className="flex justify-center items-center">
        <p className="text-2xl font-extrabold text-[#000057]">Yiedie</p>
        <Icon
          icon="majesticons:chevron-down-line"
          className="w-6 h-6 text-[#000057] -mb-2 font-extrabold"
        />
        <Avatar className="w-10 h-10 border absolute left-3 bg-[#000057] rounded-full ">
          <AvatarImage src={normalizeMediaUrl(currentUser?.avatarUrl)} />
          <AvatarFallback>{initials(currentUser?.fullName)}</AvatarFallback>
        </Avatar>
      </div>
      <div className="flex justify-between items-center mt-4">
        <div className="flex gap-2 rounded-2xl border border-white/45 bg-white/30 p-1 shadow-sm backdrop-blur-xl backdrop-saturate-150">
          <button
            type="button"
            aria-pressed={feedMode === "for-you"}
            onClick={() => onModeChange("for-you")}
            className={`rounded-2xl py-2 px-5 font-light text-sm backdrop-blur-md ${feedMode === "for-you" ? "bg-[#000057]/60 text-white shadow-sm" : "bg-white/15 text-[#000057]"}`}
          >
            For You
          </button>
          <button
            type="button"
            aria-pressed={feedMode === "latest"}
            onClick={() => onModeChange("latest")}
            className={`rounded-2xl py-2 px-5 font-light text-sm backdrop-blur-md ${feedMode === "latest" ? "bg-[#000057]/60 text-white shadow-sm" : "bg-white/15 text-[#000057]"}`}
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
            <button type="button" aria-label="Search feed" onClick={() => setSearchOpen(true)}>
              <Icon
                icon="akar-icons:search"
                className="w-6 h-6 text-[#000057] font-extrabold"
              />
            </button>
          )}
        </div>
      </div>
      {posts.length > 0 && (
        <div className="mt-4 w-full min-w-0 overflow-x-auto flex items-start gap-2 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {posts.slice(0, 2).map((post, index) => (
            <div key={post.id} className={`${index % 2 ? "bg-[#FF9001]" : "bg-[#000057]"} rounded-3xl p-2 flex items-center w-[80%] shrink-0 gap-2`}>
              <Avatar className="w-8 h-8 shrink-0">
                <AvatarImage src={normalizeMediaUrl(post.authorAvatarUrl)} />
                <AvatarFallback>{initials(post.authorName)}</AvatarFallback>
              </Avatar>
              <p className="text-white text-sm font-light truncate">{post.message}</p>
              <p className="text-[#FF9001] font-bold text-sm shrink-0">+{formatCount(post.likes)}</p>
            </div>
          ))}
        </div>
      )}
      {mediaPosts.length > 0 && (
        <div className="mt-3 w-full min-w-0 flex items-start gap-3 overflow-x-auto pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
          {mediaPosts.map((post) => (
            <a
              key={post.id}
              href={`#post-${encodeURIComponent(post.id)}`}
              className="h-45 w-35 shrink-0 rounded-2xl border border-[#ACA9FF] relative overflow-hidden"
            >
              {post.mediaType === "video" ? (
                <video src={post.mediaUrl} muted playsInline className="w-full h-full object-cover" />
              ) : (
                <img src={post.mediaUrl} alt={`Post by ${post.authorName}`} className="w-full h-full object-cover" />
              )}
              <div className="absolute left-1 top-1 h-10 w-10 rounded-full z-10">
                <Avatar className="w-10 h-10 shrink-0">
                  <AvatarImage src={normalizeMediaUrl(post.authorAvatarUrl)} />
                  <AvatarFallback>{initials(post.authorName)}</AvatarFallback>
                </Avatar>
              </div>
              <p title={post.authorHandle} className="absolute z-10 left-2 right-2 bottom-2 overflow-hidden whitespace-nowrap text-ellipsis rounded-2xl bg-[#e0e0ed72] px-2 py-1 text-center text-xs font-extrabold">
                {post.authorHandle}
              </p>
            </a>
          ))}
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
              <div className="ml-12 mt-3 space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
                <Skeleton className="mt-3 h-40 w-full rounded-2xl" />
                <div className="flex justify-between pt-2">
                  {[0, 1, 2, 3, 4].map((action) => <Skeleton key={action} className="h-5 w-9 rounded-full" />)}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <p className="mt-5 rounded-2xl border p-5 text-center text-sm text-slate-500">
          {feedSearch ? "No posts match your search." : "No posts yet."}
        </p>
      ) : (
        posts.map((post) => (
          <div key={post.id} id={`post-${post.id}`} className="min-h-70 border mt-5 rounded-2xl p-2 scroll-mt-4">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar className="w-10 h-10 shrink-0">
                  <AvatarImage src={normalizeMediaUrl(post.authorAvatarUrl)} />
                  <AvatarFallback>{initials(post.authorName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs truncate">
                    {post.authorName}{" "}
                    <span className="text-[#FF9001]">{post.createdAt}</span>
                  </p>
                  <p className="text-xs">{post.authorHandle}</p>
                </div>
              </div>
              <div className="relative">
                <button type="button" aria-label="Post actions" onClick={() => setOpenPostMenu((current) => current === post.id ? null : post.id)}>
                  <Icon icon="bi:three-dots" className="w-6 h-6 text-[#000057] font-extrabold" />
                </button>
                {openPostMenu === post.id && (
                  <div className="absolute right-0 z-10 mt-1 flex min-w-32 flex-col rounded-xl border bg-white p-1 shadow-lg">
                    <button type="button" onClick={() => { setOpenPostMenu(null); onSave(post.id); }} className="rounded-lg px-3 py-2 text-left text-xs">{post.saved ? "Remove saved" : "Save post"}</button>
                    <button type="button" onClick={() => { setOpenPostMenu(null); onShare(post.id); }} className="rounded-lg px-3 py-2 text-left text-xs">Share post</button>
                  </div>
                )}
              </div>
            </div>
            <div className="ml-12 mt-2">
              {post.topics && post.topics.length > 0 && (
                <p className="mb-1 text-xs text-[#000057]">{post.topics.map((topic) => `#${topic.title}`).join(" ")}</p>
              )}
              <p className="text-xs font-light whitespace-pre-wrap">{post.message}</p>
              {post.mediaUrl && post.mediaType === "video" ? (
                <video src={post.mediaUrl} controls className="w-full h-40 object-cover rounded-2xl mt-2" />
              ) : post.mediaUrl ? (
                <img src={post.mediaUrl} alt="Post media" className="w-full h-40 object-cover rounded-2xl mt-2" />
              ) : null}
              <div className="flex justify-between items-center mt-2 pr-5 py-3">
                <button type="button" aria-label={post.liked ? "Unlike post" : "Like post"} aria-pressed={post.liked} onClick={() => onLike(post.id)} className={`flex items-center gap-1 ${post.liked ? "text-red-500" : "text-[#757575]"}`}>
                  <Icon icon="flat-color-icons:like" className="w-5 h-5 font-bold" />
                  <p className="text-[10px] font-bold">{formatCount(post.likes)}</p>
                </button>
                <button type="button" aria-expanded={Boolean(expandedComments[post.id])} onClick={() => onToggleComments(post.id)} className="flex items-center gap-1 text-[#757575]">
                  <Icon icon="iconamoon:comment" className="w-5 h-5 font-bold" />
                  <p className="text-[10px] font-bold">{formatCount(post.comments.length)}</p>
                </button>
                <button type="button" aria-label={post.reposted ? "Undo repost" : "Repost"} aria-pressed={post.reposted} onClick={() => onRepost(post.id)} className={`flex items-center gap-1 ${post.reposted ? "text-green-600" : "text-[#757575]"}`}>
                  <Icon icon="hugeicons:repost" className="w-5 h-5 font-bold" />
                  <p className="text-[10px] font-bold">{formatCount(post.reposts)}</p>
                </button>
                <button type="button" aria-label={post.saved ? "Remove saved post" : "Save post"} aria-pressed={post.saved} onClick={() => onSave(post.id)} className={`flex items-center gap-1 ${post.saved ? "text-amber-500" : "text-[#757575]"}`}>
                  <Icon icon="reicon:save-add" className="w-5 h-5 font-bold" />
                  <p className="text-[10px] font-bold">{formatCount(post.saves)}</p>
                </button>
                <button type="button" aria-label="Share post" onClick={() => onShare(post.id)} className="flex items-center gap-1 text-[#757575]">
                  <Icon icon="basil:share-outline" className="w-5 h-5 font-bold" />
                  <p className="text-[10px] font-bold">Share</p>
                </button>
              </div>
              {expandedComments[post.id] && (
                <div className="space-y-2 border-t pt-2">
                  {post.comments.map((comment) => (
                    <div key={comment.id} className="flex items-start gap-2">
                      <Avatar className="h-7 w-7 shrink-0">
                        <AvatarImage src={normalizeMediaUrl(comment.authorAvatarUrl)} />
                        <AvatarFallback className="text-[9px]">{initials(comment.authorName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold">{comment.authorName}</p>
                        <p className="text-xs whitespace-pre-wrap wrap-break-word">{comment.body}</p>
                      </div>
                    </div>
                  ))}
                  {post.comments.length === 0 && <p className="text-xs text-slate-500">No comments yet.</p>}
                  <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); onAddComment(post.id); }}>
                    <input value={commentDrafts[post.id] ?? ""} onChange={(event) => onCommentDraftChange(post.id, event.target.value)} placeholder="Write a comment" className="h-9 min-w-0 flex-1 rounded-2xl bg-[#f2f2f2] px-3 text-xs outline-none" />
                    <button type="submit" disabled={!commentDrafts[post.id]?.trim()} className="rounded-2xl bg-[#000057] px-3 text-xs font-semibold text-white disabled:opacity-50">Post</button>
                  </form>
                </div>
              )}
            </div>
          </div>
        ))
      )}
      {hasMorePosts && (
        <button type="button" onClick={onLoadMore} disabled={loadingMorePosts} className="mt-4 w-full rounded-full border border-[#000057] px-5 py-2 text-sm font-bold text-[#000057] disabled:opacity-60">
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
          const left = Math.max(8, Math.min(window.innerWidth - 64, start.left + start.offsetX + dx));
          const top = Math.max(8, Math.min(window.innerHeight - 64, start.top + start.offsetY + dy));
          setDragOffset({ x: left - start.left, y: top - start.top });
        }}
        onPointerUp={(event) => {
          if (dragStart.current?.pointerId === event.pointerId) dragStart.current = null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          window.setTimeout(() => { dragged.current = false; }, 250);
        }}
        onPointerCancel={() => { dragStart.current = null; }}
        onClick={() => {
          if (dragged.current) return;
          setComposerOpen(true);
        }}
        style={{ transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`, touchAction: "none" }}
        className="fixed bottom-24 right-4 z-50 flex h-14 items-center gap-2 rounded-full bg-[#000057]/85 px-5 text-sm font-semibold text-white shadow-xl backdrop-blur-xl"
      >
        <Icon icon="akar-icons:plus" className="h-5 w-5" />
        
      </button>
      {composerOpen && (
        <div className="fixed inset-0 z-70 flex items-end justify-center bg-black/35 p-3 pb-24 backdrop-blur-sm" onClick={() => setComposerOpen(false)}>
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-feed-composer-title"
            className="w-full max-w-lg rounded-3xl border border-white/70 bg-white/80 p-4 shadow-2xl backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
            onSubmit={async (event) => {
              event.preventDefault();
              if (creatingPost || (!composerText.trim() && !composerMediaUrl)) return;
              setSubmittingPost(true);
              await onCreatePost();
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="mobile-feed-composer-title" className="font-bold text-[#000057]">Create a post</h2>
              <button type="button" aria-label="Close post composer" onClick={() => setComposerOpen(false)} className="rounded-full px-2 py-1 text-lg text-slate-600">×</button>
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
                  <video src={composerMediaUrl} controls className="max-h-48 w-full rounded-xl object-contain" />
                ) : (
                  <img src={composerMediaUrl} alt="Post media preview" className="max-h-48 w-full rounded-xl object-contain" />
                )}
              </div>
            )}
            {postError && <p role="alert" className="mt-2 text-sm text-rose-700">{postError}</p>}
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex gap-3">
                <button type="button" onClick={() => onSelectMedia("image")} className="text-xs font-semibold text-[#000057]">Add image</button>
                <button type="button" onClick={() => onSelectMedia("video")} className="text-xs font-semibold text-[#000057]">Add video</button>
              </div>
              <button type="submit" disabled={creatingPost || (!composerText.trim() && !composerMediaUrl)} className="rounded-full bg-[#000057] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {creatingPost ? "Posting…" : "Post"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FeedsMobile;
