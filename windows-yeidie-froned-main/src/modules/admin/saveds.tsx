import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { MobileBottomNav } from "../../components/mobile-bottom-nav";
import {
  api,
  normalizeMediaUrl,
  type Post,
  type User,
} from "../../lib/api";

const SAVED_PAGE_SIZE = 20;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";

const Saveds = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");

  const fetchSavedPosts = useCallback(
    async (offset = 0) =>
      api.posts({
        mode: "saved",
        limit: SAVED_PAGE_SIZE,
        offset,
      }),
    [],
  );

  useEffect(() => {
    let active = true;
    void Promise.all([api.me(), fetchSavedPosts()])
      .then(([currentUser, response]) => {
        if (!active) return;
        setUser(currentUser);
        setPosts(response.posts);
        setHasMore(response.posts.length === SAVED_PAGE_SIZE);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (
          cause &&
          typeof cause === "object" &&
          "status" in cause &&
          cause.status === 401
        ) {
          navigate("/", { replace: true });
          return;
        }
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load your saved posts.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSavedPosts, navigate]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetchSavedPosts(posts.length);
      setPosts((current) => [...current, ...response.posts]);
      setHasMore(response.posts.length === SAVED_PAGE_SIZE);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load more saved posts.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const removeSavedPost = async (postId: string) => {
    setError("");
    try {
      const result = await api.savePost(postId);
      if (!result.saved) {
        setPosts((current) => current.filter((post) => post.id !== postId));
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to remove this saved post.",
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f7ff] px-3 py-5 pb-24 sm:px-5">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#1900FF]">Yiedie</p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0A0332]">
            Saved posts
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Posts you have saved are private to your account.
          </p>
        </div>
        {user && (
          <Avatar className="h-10 w-10">
            <AvatarImage
              src={normalizeMediaUrl(user.avatarUrl)}
              alt={`${user.fullName} profile picture`}
            />
            <AvatarFallback>{initials(user.fullName)}</AvatarFallback>
          </Avatar>
        )}
      </header>

      <nav
        aria-label="Dashboard"
        className="mx-auto mt-5 flex max-w-5xl flex-wrap gap-2"
      >
        <button
          type="button"
          onClick={() => navigate("/dashboard/feeds")}
          className="rounded-full border border-[#1900FF] px-4 py-2 text-sm font-semibold text-[#1900FF] hover:bg-[#1900FF]/5"
        >
          Feeds
        </button>
        <button
          type="button"
          onClick={() => navigate("/dashboard/discovery")}
          className="rounded-full border border-[#1900FF] px-4 py-2 text-sm font-semibold text-[#1900FF] hover:bg-[#1900FF]/5"
        >
          Discover
        </button>
        <button
          type="button"
          onClick={() => navigate("/dashboard/messages")}
          className="rounded-full border border-[#1900FF] px-4 py-2 text-sm font-semibold text-[#1900FF] hover:bg-[#1900FF]/5"
        >
          Messages
        </button>
      </nav>

      <main className="mx-auto mt-5 flex max-w-5xl flex-col gap-4">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}{" "}
            <button
              type="button"
              onClick={() => {
                setError("");
                setLoading(true);
                void fetchSavedPosts()
                  .then((response) => {
                    setPosts(response.posts);
                    setHasMore(response.posts.length === SAVED_PAGE_SIZE);
                  })
                  .catch((cause: unknown) => {
                    setError(
                      cause instanceof Error
                        ? cause.message
                        : "Unable to load your saved posts.",
                    );
                  })
                  .finally(() => setLoading(false));
              }}
              className="font-bold underline"
            >
              Retry
            </button>
          </p>
        )}

        {loading ? (
          <div role="status" aria-label="Loading saved posts" className="space-y-4">
            {[0, 1, 2].map((item) => (
              <article key={item} className="rounded-2xl border border-color1 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-3 w-36" />
                    <Skeleton className="h-2.5 w-24" />
                  </div>
                </div>
                <Skeleton className="mt-4 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-4/5" />
                <Skeleton className="mt-4 h-40 w-full rounded-xl" />
                <div className="mt-4 flex gap-5">
                  {[0, 1, 2, 3].map((action) => <Skeleton key={action} className="h-5 w-10 rounded-full" />)}
                </div>
              </article>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-color1 bg-white p-8 text-center">
            <h2 className="font-bold text-[#0A0332]">Nothing saved yet</h2>
            <p className="mt-2 text-sm text-gray-600">
              Save a post from your feed and it will appear here.
            </p>
            <button
              type="button"
              onClick={() => navigate("/dashboard/feeds")}
              className="mt-4 rounded-full bg-[#1900FF] px-5 py-2 text-sm font-bold text-white hover:bg-[#1200cc]"
            >
              Browse feeds
            </button>
          </section>
        ) : (
          posts.map((post) => (
            <article
              key={post.id}
              className="rounded-2xl border border-color1 bg-white p-4 shadow-sm sm:p-5"
            >
              {post.topics && post.topics.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {post.topics.map((topic) => (
                    <span
                      key={topic.slug}
                      className="rounded-full bg-[#F3F7FF] px-3 py-1 text-xs font-semibold text-[#1900FF]"
                    >
                      #{topic.title}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-start gap-3">
                <Avatar className="h-10 w-10 shrink-0">
                  <AvatarImage
                    src={normalizeMediaUrl(post.author.avatarUrl)}
                    alt={`${post.author.fullName} profile picture`}
                  />
                  <AvatarFallback>
                    {initials(post.author.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <p className="text-sm font-bold text-[#0A0332]">
                      {post.author.fullName}
                    </p>
                    <time
                      dateTime={post.createdAt}
                      className="text-xs text-gray-500"
                    >
                      {new Date(post.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800">
                    {post.body}
                  </p>
                  {post.mediaUrl &&
                    (post.mediaType === "video" ? (
                      <video
                        src={normalizeMediaUrl(post.mediaUrl)}
                        controls
                        preload="metadata"
                        className="mt-3 max-h-[65vh] w-full rounded-xl bg-black object-contain"
                      />
                    ) : (
                      <img
                        src={normalizeMediaUrl(post.mediaUrl)}
                        alt="Saved post attachment"
                        loading="lazy"
                        className="mt-3 max-h-[65vh] w-full rounded-xl object-contain"
                      />
                    ))}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-500">
                  {post.likes ?? 0} likes · {post.comments?.length ?? 0} comments
                </p>
                <button
                  type="button"
                  onClick={() => void removeSavedPost(post.id)}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#1900FF] hover:bg-[#F3F7FF]"
                >
                  Remove from saved
                </button>
              </div>
            </article>
          ))
        )}

        {!loading && hasMore && (
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="self-center rounded-full border border-[#1900FF] px-5 py-2 text-sm font-bold text-[#1900FF] hover:bg-[#1900FF] hover:text-white disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        )}
      </main>
      <MobileBottomNav />
    </div>
  );
};

export default Saveds;
