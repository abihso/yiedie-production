import { Images } from "../../../assets/images";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import DiscoverOutlinedIcon from "@iconify-react/weui/discover-outlined";
import SaveIcon from "@iconify-react/reicon/save";
import MessageRoundIcon from "@iconify-react/mage/message-round";
import HomeBrokenIcon from "@iconify-react/solar/home-broken";
import PlusIcon from "@iconify-react/akar-icons/plus";
import CommentOutlineIcon from "@iconify-react/basil/comment-outline";
import ImageIcon from "@iconify-react/akar-icons/image";
import VideoOutlineIcon from "@iconify-react/basil/video-outline";
import GlobeIcon from "@iconify-react/entypo/globe";
import LikeIcon from "@iconify-react/icon-park-solid/like";
import ThreeDotsIcon from "@iconify-react/bi/three-dots";
import RepostIcon from "@iconify-react/hugeicons/repost";
import SaveAddIcon from "@iconify-react/reicon/save-add";
import ShareOutlineIcon from "@iconify-react/cuida/share-outline";
import SearchIcon from "@iconify-react/glyphs/search";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  api,
  normalizeMediaUrl,
  type Post,
  type User,
  type Topic,
  type DiscoveryTopic,
  type SuggestedPerson,
  type FeedMode,
} from "../../../lib/api";
import {
  TopicChoices,
  TopicCards,
  DiscoveryPosts,
  SuggestedPeople,
} from "./discovery-panels";
import { MobileBottomNav } from "../../../components/mobile-bottom-nav";
import FeedsMobile from "../../../components/feeds-mobile";
import { Skeleton } from "@/components/ui/skeleton";
import { useCalls } from "../../../features/calls/call-context";

const FEED_PAGE_SIZE = 20;

const Feeds = () => {
  const navigate = useNavigate();
  const [selectedStatus, setSelectedStatus] = useState<
    "feeds" | "happening" | "suggested"
  >("feeds");
  const [feedMode, setFeedMode] = useState<FeedMode>("latest");
  const [topicFilter, setTopicFilter] = useState<Topic | null>(null);
  const [availableTopics, setAvailableTopics] = useState<Topic[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [savedInterests, setSavedInterests] = useState<string[]>([]);
  const [savingInterests, setSavingInterests] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [composerTopics, setComposerTopics] = useState<string[]>([]);
  const [suggestedTopics, setSuggestedTopics] = useState<DiscoveryTopic[]>([]);
  const [trendingTopics, setTrendingTopics] = useState<DiscoveryTopic[]>([]);
  const [suggestedPosts, setSuggestedPosts] = useState<Post[]>([]);
  const [latestPosts, setLatestPosts] = useState<Post[]>([]);
  const [discoveryError, setDiscoveryError] = useState("");
  const [preferenceMessage, setPreferenceMessage] = useState("");
  const [pendingFollows, setPendingFollows] = useState<string[]>([]);
  const [feedSearch, setFeedSearch] = useState("");
  const [expandedComments, setExpandedComments] = useState<
    Record<string, boolean>
  >({});
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [creatingPost, setCreatingPost] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [sharePostId, setSharePostId] = useState<string | null>(null);
  const [shareComment, setShareComment] = useState("");
  const [isSharingPost, setIsSharingPost] = useState(false);
  const [openPostMenu, setOpenPostMenu] = useState<string | null>(null);
  const pendingFollowIds = useRef(new Set<string>());
  const loadingMoreRef = useRef(false);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const postRequest = useRef(0);
  const feedQuery = useRef<{ mode: FeedMode; topic?: string }>({
    mode: "for-you",
  });
  const discoveryRequest = useRef(0);
  type FeedComment = {
    id: string;
    authorName: string;
    authorAvatarUrl?: string | null;
    body: string;
    createdAt: string;
  };

  type FeedPost = {
    topics?: Topic[];
    reason?: string;
    feedItemId?: string;
    shareComment?: string;
    repostedBy?: { id: string; fullName: string; avatarUrl?: string | null } | null;
    id: string;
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
    comments: FeedComment[];
    reposts: number;
    reposted: boolean;
    saved: boolean;
    saves: number;
  };

  const [composerText, setComposerText] = useState("");
  const [composerMediaType, setComposerMediaType] = useState<
    "image" | "video" | null
  >(null);
  const [composerMediaUrl, setComposerMediaUrl] = useState("");
  const [composerMediaFile, setComposerMediaFile] = useState<File | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>(
    {},
  );
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [followUsers, setFollowUsers] = useState<SuggestedPerson[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [feedError, setFeedError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { socket } = useCalls();

  const normalizePostMediaUrl = (url?: string) =>
    url ? (normalizeMediaUrl(url) ?? url) : undefined;

  const formatCompactCount = (value: number) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return String(value);
  };

  const refreshPosts = useCallback(async () => {
    const request = ++postRequest.current;
    try {
      const options = { ...feedQuery.current, limit: FEED_PAGE_SIZE, offset: 0 };
      const response = currentUser
        ? await api.posts(options)
        : await api.publicPosts({ topic: options.topic, limit: options.limit, offset: options.offset });
      if (request !== postRequest.current) return;
      const loadedPosts = response.posts.map((post: Post) => ({
        feedItemId: post.feedItemId,
        repostedBy: post.repostedBy,
        shareComment: post.shareComment,
        id: post.id,
        topics: post.topics,
        reason: post.reason,
        authorName: post.author?.fullName ?? "Community member",
        authorAvatarUrl: post.author?.avatarUrl,
        authorHandle: `@${(post.author?.fullName ?? "member")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "")}`,
        message: post.body || "Shared an update with the community.",
        mediaType: post.mediaType ?? undefined,
        mediaUrl: post.mediaUrl
          ? (normalizeMediaUrl(post.mediaUrl) ?? post.mediaUrl)
          : undefined,
        createdAt: new Date(post.createdAt).toLocaleString(),
        originalCreatedAt: post.originalCreatedAt
          ? new Date(post.originalCreatedAt).toLocaleString()
          : undefined,
        likes: Number(post.likes ?? 0),
        liked: Boolean(post.liked),
        comments: (post.comments ?? []).map((comment) => ({
          id: comment.id,
          authorName: comment.author?.fullName ?? "Community member",
          authorAvatarUrl: comment.author?.avatarUrl,
          body: comment.body,
          createdAt: new Date(comment.createdAt).toLocaleString(),
        })),
        reposts: Number(post.reposts ?? 0),
        reposted: Boolean(post.reposted),
        saved: Boolean(post.saved),
        saves: Number(post.saves ?? 0),
      }));
      setPosts(loadedPosts);
      setHasMorePosts(response.posts.length === FEED_PAGE_SIZE);
      setFeedError("");
    } catch (error) {
      if (request !== postRequest.current) return;
      setFeedError(
        error instanceof Error ? error.message : "Unable to refresh the feed.",
      );
    } finally {
      if (request === postRequest.current) setLoadingPosts(false);
    }
  }, [currentUser]);

  const loadMorePosts = async () => {
    if (loadingMoreRef.current || !hasMorePosts) return;
    loadingMoreRef.current = true;
    setLoadingMorePosts(true);
    setFeedError("");
    const request = postRequest.current;
    try {
      const options = { ...feedQuery.current, limit: FEED_PAGE_SIZE, offset: posts.length };
      const response = currentUser
        ? await api.posts(options)
        : await api.publicPosts({ topic: options.topic, limit: options.limit, offset: options.offset });
      if (request !== postRequest.current) return;
      const loadedPosts = response.posts.map((post: Post) => ({
        feedItemId: post.feedItemId,
        repostedBy: post.repostedBy,
        shareComment: post.shareComment,
        id: post.id,
        topics: post.topics,
        reason: post.reason,
        authorName: post.author?.fullName ?? "Community member",
        authorAvatarUrl: post.author?.avatarUrl,
        authorHandle: `@${(post.author?.fullName ?? "member")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "")}`,
        message: post.body || "Shared an update with the community.",
        mediaType: post.mediaType ?? undefined,
        mediaUrl: post.mediaUrl
          ? (normalizeMediaUrl(post.mediaUrl) ?? post.mediaUrl)
          : undefined,
        createdAt: new Date(post.createdAt).toLocaleString(),
        originalCreatedAt: post.originalCreatedAt
          ? new Date(post.originalCreatedAt).toLocaleString()
          : undefined,
        likes: Number(post.likes ?? 0),
        liked: Boolean(post.liked),
        comments: (post.comments ?? []).map((comment) => ({
          id: comment.id,
          authorName: comment.author?.fullName ?? "Community member",
          authorAvatarUrl: comment.author?.avatarUrl,
          body: comment.body,
          createdAt: new Date(comment.createdAt).toLocaleString(),
        })),
        reposts: Number(post.reposts ?? 0),
        reposted: Boolean(post.reposted),
        saved: Boolean(post.saved),
        saves: Number(post.saves ?? 0),
      }));
      setPosts((current) => [...current, ...loadedPosts]);
      setHasMorePosts(response.posts.length === FEED_PAGE_SIZE);
    } catch (error) {
      if (request === postRequest.current) {
        setFeedError(
          error instanceof Error ? error.message : "Unable to load more posts.",
        );
      }
    } finally {
      loadingMoreRef.current = false;
      setLoadingMorePosts(false);
    }
  };

  const refreshDiscovery = useCallback(async () => {
    if (!currentUser) {
      setLoadingUsers(false);
      return;
    }
    const request = ++discoveryRequest.current;
    const [suggestions, trends] = await Promise.allSettled([
      api.suggestions(),
      api.trends(),
    ]);
    if (request !== discoveryRequest.current) return;
    if (suggestions.status === "fulfilled") {
      setSuggestedTopics(suggestions.value.topics);
      setFollowUsers(suggestions.value.people);
      setSuggestedPosts(suggestions.value.posts);
    }
    if (trends.status === "fulfilled") {
      setTrendingTopics(trends.value.topics);
      setLatestPosts(trends.value.posts);
    }
    const failures = [
      suggestions.status === "rejected" &&
        `Suggestions: ${suggestions.reason instanceof Error ? suggestions.reason.message : "request failed"}`,
      trends.status === "rejected" &&
        `Trending topics: ${trends.reason instanceof Error ? trends.reason.message : "request failed"}`,
    ].filter(Boolean);
    setDiscoveryError(failures.length ? failures.join(" ") : "");
    setLoadingUsers(false);
  }, [currentUser]);

  const loadPreferences = useCallback(async () => {
    try {
      const preferences = await api.discoveryPreferences();
      setAvailableTopics(preferences.topics);
      setInterests(preferences.interests);
      setSavedInterests(preferences.interests);
      setPreferencesLoaded(true);
      setPreferenceMessage("");
    } catch {
      setPreferenceMessage("Unable to load your interests. Please retry.");
    }
  }, []);

  const invalidateDiscovery = useCallback(() => {
    discoveryRequest.current++;
  }, []);
  const invalidatePosts = useCallback(() => {
    postRequest.current++;
  }, []);
  const requireAccount = () => {
    if (currentUser) return true;
    setActionError("Sign in or create an account to use this feature.");
    return false;
  };

  useEffect(() => {
    let active = true;
    api
      .me()
      .then(async (user) => {
        const profile = await api.user(user.id).catch(() => user);
        if (active) {
          setCurrentUser({ ...user, ...profile });
          setFeedMode("for-you");
        }
      })
      .catch(() => {
        if (active) setCurrentUser(null);
      })
      .finally(() => {
        if (active) setAuthResolved(true);
      });
    return () => {
      active = false;
      invalidateDiscovery();
    };
  }, [invalidateDiscovery]);

  useEffect(() => {
    if (!authResolved) return;
    if (!currentUser) {
      setLoadingUsers(false);
      return;
    }
    void loadPreferences();
    void refreshDiscovery();
  }, [authResolved, currentUser, loadPreferences, refreshDiscovery]);

  useEffect(() => {
    let active = true;
    feedQuery.current = { mode: feedMode, topic: topicFilter?.slug };
    void Promise.resolve().then(() => {
      if (active) void refreshPosts();
    });
    return () => {
      active = false;
      invalidatePosts();
    };
  }, [feedMode, topicFilter, refreshPosts, invalidatePosts]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void refreshPosts();
        void refreshDiscovery();
      }, 400);
    };
    const refreshFollow = (update: {
      followerId: string;
      followingId: string;
    }) => {
      refresh();
      if (
        currentUser?.id &&
        [update.followerId, update.followingId].includes(currentUser.id)
      ) {
        void api
          .user(currentUser.id)
          .then((profile) =>
            setCurrentUser((current) =>
              current?.id === profile.id ? { ...current, ...profile } : current,
            ),
          )
          .catch(() => {});
      }
    };
    socket?.on("feed:updated", refresh);
    socket?.on("follow:updated", refreshFollow);
    socket?.on("discovery:updated", refresh);
    socket?.on("connect", refresh);
    // Also age out trends when the community is quiet or the socket is offline.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refreshDiscovery();
    }, 60_000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      socket?.off("feed:updated", refresh);
      socket?.off("follow:updated", refreshFollow);
      socket?.off("discovery:updated", refresh);
      socket?.off("connect", refresh);
    };
  }, [refreshPosts, refreshDiscovery, socket, currentUser?.id]);

  const handleFollowToggle = async (personId: string, isFollowing: boolean) => {
    if (!requireAccount()) return;
    if (pendingFollowIds.current.has(personId)) return;
    pendingFollowIds.current.add(personId);
    setPendingFollows([...pendingFollowIds.current]);
    try {
      if (isFollowing) await api.unfollowUser(personId);
      else await api.followUser(personId);
      setFollowUsers((current) =>
        current.filter((person) => person.id !== personId),
      );
      await Promise.all([refreshDiscovery(), refreshPosts()]);
    } catch (error) {
      setDiscoveryError(
        error instanceof Error
          ? error.message
          : "Unable to follow this person.",
      );
    } finally {
      pendingFollowIds.current.delete(personId);
      setPendingFollows([...pendingFollowIds.current]);
    }
  };

  const saveInterests = async () => {
    setSavingInterests(true);
    setPreferenceMessage("");
    try {
      const result = await api.saveInterests(interests);
      setSavedInterests(result.interests);
      setPreferenceMessage(
        "Interests saved. Your suggestions have been updated.",
      );
      await Promise.all([refreshDiscovery(), refreshPosts()]);
    } catch (error) {
      setPreferenceMessage(
        error instanceof Error ? error.message : "Unable to save interests.",
      );
    } finally {
      setSavingInterests(false);
    }
  };

  const openTopic = (topic: Topic) => {
    if (topicFilter?.slug === topic.slug && feedMode === "latest") {
      setSelectedStatus("feeds");
      return;
    }
    postRequest.current++;
    setTopicFilter(topic);
    setFeedMode("latest");
    setSelectedStatus("feeds");
    setLoadingPosts(true);
    setPosts([]);
  };

  const handleSelectMedia = (type: "image" | "video") => {
    setComposerMediaType(type);
    fileInputRef.current?.click();
  };

  const handleLikeToggle = async (postId: string) => {
    if (!requireAccount()) return;
    setActionError("");
    setActionMessage("");
    const previous = posts.find((post) => post.id === postId);
    const nextLiked = !(previous?.liked ?? false);
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          liked: nextLiked,
          likes: Math.max(0, post.likes + (nextLiked ? 1 : -1)),
        };
      }),
    );

    try {
      const result = await api.likePost(postId);
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? { ...post, liked: result.liked, likes: result.likes }
            : post,
        ),
      );
    } catch (error) {
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                liked: previous?.liked ?? false,
                likes: previous?.likes ?? 0,
              }
            : post,
        ),
      );
      setActionError(
        error instanceof Error ? error.message : "Unable to update like.",
      );
    }
  };

  const handleCommentDraftChange = (postId: string, value: string) => {
    setCommentDrafts((current) => ({ ...current, [postId]: value }));
  };

  const handleAddComment = async (postId: string) => {
    if (!requireAccount()) return;
    const draft = (commentDrafts[postId] ?? "").trim();
    if (!draft) return;
    setActionError("");
    setActionMessage("");

    const currentUserName = currentUser?.fullName || "You";
    const optimisticComment: FeedComment = {
      id: `${postId}-${Date.now()}`,
      authorName: currentUserName,
      body: draft,
      createdAt: "just now",
    };

    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: [...post.comments, optimisticComment],
            }
          : post,
      ),
    );
    setCommentDrafts((current) => ({ ...current, [postId]: "" }));

    try {
      const result = await api.commentOnPost(postId, draft);
      const savedComment = result.comment;
      setPosts((currentPosts) =>
        currentPosts.map((post) => {
          if (post.id !== postId) return post;
          const nextComment = savedComment
            ? {
                id: savedComment.id,
                authorName: savedComment.author?.fullName || currentUserName,
                body: savedComment.body,
                createdAt: new Date(savedComment.createdAt).toLocaleString(),
              }
            : optimisticComment;
          return {
            ...post,
            comments: [
              ...post.comments.filter(
                (item) => item.id !== optimisticComment.id,
              ),
              nextComment,
            ],
          };
        }),
      );
    } catch (error) {
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: post.comments.filter(
                  (item) => item.id !== optimisticComment.id,
                ),
              }
            : post,
        ),
      );
      setCommentDrafts((current) => ({ ...current, [postId]: draft }));
      setActionError(
        error instanceof Error ? error.message : "Unable to add comment.",
      );
    }
  };

  const handleRepostToggle = async (postId: string) => {
    if (!requireAccount()) return;
    setActionError("");
    setActionMessage("");
    const previous = posts.find((post) => post.id === postId);
    const nextReposted = !(previous?.reposted ?? false);
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          reposted: nextReposted,
          reposts: Math.max(0, post.reposts + (nextReposted ? 1 : -1)),
        };
      }),
    );

    try {
      const result = await api.repostPost(postId);
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? { ...post, reposted: result.reposted, reposts: result.reposts }
            : post,
        ),
      );
    } catch (error) {
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                reposted: previous?.reposted ?? false,
                reposts: previous?.reposts ?? 0,
              }
            : post,
        ),
      );
      setActionError(
        error instanceof Error ? error.message : "Unable to update repost.",
      );
    }
  };

  const handleSaveToggle = async (postId: string) => {
    if (!requireAccount()) return;
    setActionError("");
    setActionMessage("");
    const previous = posts.find((post) => post.id === postId);
    const nextSaved = !(previous?.saved ?? false);
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          saved: nextSaved,
          saves: Math.max(0, post.saves + (nextSaved ? 1 : -1)),
        };
      }),
    );

    try {
      const result = await api.savePost(postId);
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? { ...post, saved: result.saved, saves: result.saves }
            : post,
        ),
      );
    } catch (error) {
      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                saved: previous?.saved ?? false,
                saves: previous?.saves ?? 0,
              }
            : post,
        ),
      );
      setActionError(
        error instanceof Error ? error.message : "Unable to update saved post.",
      );
    }
  };

  const handleShare = (postId: string) => {
    if (!requireAccount()) return;
    setActionError("");
    setActionMessage("");
    setSharePostId(postId);
    setShareComment("");
  };

  const publishShare = async () => {
    if (!requireAccount()) return;
    if (!sharePostId || isSharingPost) return;
    setIsSharingPost(true);
    setActionError("");
    try {
      await api.repostPost(sharePostId, shareComment.trim());
      await refreshPosts();
      setActionMessage("Post shared to your feed.");
      setSharePostId(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Unable to share this post.",
      );
    } finally {
      setIsSharingPost(false);
    }
  };

  const copyPostLink = async (postId: string) => {
    setActionError("");
    setActionMessage("");
    if (!navigator.clipboard || !window.isSecureContext) {
      setActionError("Copying links is unavailable in this browser.");
      return;
    }
    const postUrl = new URL(window.location.href);
    postUrl.hash = `post-${encodeURIComponent(postId)}`;
    try {
      await navigator.clipboard.writeText(postUrl.toString());
      setActionMessage("Post link copied.");
      setOpenPostMenu(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Unable to copy the post link.",
      );
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    setComposerMediaFile(selectedFile);
    const reader = new FileReader();
    reader.onload = () => {
      setComposerMediaUrl(String(reader.result ?? ""));
      setComposerMediaType(
        selectedFile.type.startsWith("video/") ? "video" : "image",
      );
    };
    reader.readAsDataURL(selectedFile);
    event.target.value = "";
  };

  const handleCreatePost = async () => {
    if (!requireAccount()) return;
    const trimmedText = composerText.trim();
    if (
      creatingPost ||
      (!trimmedText && !composerMediaFile && !composerMediaUrl)
    )
      return;

    setCreatingPost(true);
    setFeedError("");
    try {
      const created = await api.createPost({
        topics: composerTopics,
        body: trimmedText,
        mediaType: composerMediaType ?? undefined,
        mediaFile: composerMediaFile ?? undefined,
        mediaUrl: composerMediaUrl || undefined,
      });

      const newPost: FeedPost = {
        id: created.post.id,
        topics: created.post.topics,
        authorName: created.post.author.fullName || "You",
        authorHandle: `@${(created.post.author.fullName || "you")
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "")}`,
        message: created.post.body || "Shared a new update with the community.",
        mediaType: created.post.mediaType ?? undefined,
        mediaUrl: normalizePostMediaUrl(created.post.mediaUrl),
        createdAt: new Date(created.post.createdAt).toLocaleString(),
        likes: 0,
        liked: false,
        comments: [],
        reposts: 0,
        reposted: false,
        saved: false,
        saves: 0,
      };

      if (
        feedQuery.current.mode !== "following" &&
        (!feedQuery.current.topic ||
          composerTopics.includes(feedQuery.current.topic))
      ) {
        setPosts((currentPosts) => [newPost, ...currentPosts]);
      }
      void refreshPosts();
      void refreshDiscovery();
      setComposerTopics([]);
      setComposerText("");
      setComposerMediaType(null);
      setComposerMediaUrl("");
      setComposerMediaFile(null);
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : "Unable to create post.",
      );
    } finally {
      setCreatingPost(false);
    }
  };

  // Class string for independent scrolling with invisible scrollbar
  const scrollableColumnClass =
    "mobile-feeds-scroll h-full overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";
  const searchTerm = feedSearch.trim().toLocaleLowerCase();
  const visiblePosts = posts.filter((post) => {
    if (!searchTerm) return true;
    return [
      post.authorName,
      post.authorHandle,
      post.message,
      ...(post.topics ?? []).map((topic) => topic.title),
    ].some((value) => value.toLocaleLowerCase().includes(searchTerm));
  });
  const postToShare = sharePostId
    ? posts.find((post) => post.id === sharePostId)
    : undefined;

  return (
    <div className="mobile-feeds min-h-screen sm:h-screen flex flex-col p-2 sm:p-4 overflow-y-auto sm:overflow-hidden">
      {authResolved && !currentUser && (
        <section className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d1d1d1] bg-white px-4 py-3 text-sm text-[#000057]" aria-label="Guest feed access">
          <p>Browsing as a guest. Sign in or create an account to interact with posts.</p>
          <div className="flex gap-3 font-bold">
            <a href="/" className="hover:underline">Sign in</a>
            <a href="/register" className="hover:underline">Register</a>
          </div>
        </section>
      )}
      <div className="sm:hidden">
        <FeedsMobile
          posts={visiblePosts}
          loadingPosts={loadingPosts}
          hasMorePosts={hasMorePosts}
          loadingMorePosts={loadingMorePosts}
          currentUser={currentUser}
          feedMode={feedMode}
          feedSearch={feedSearch}
          setFeedSearch={setFeedSearch}
          onModeChange={(mode) => {
            if (!currentUser && mode !== "latest") {
              setActionError("Sign in or create an account to view personalized feeds.");
              return;
            }
            if (mode === feedMode && !topicFilter) return;
            postRequest.current++;
            setPosts([]);
            setLoadingPosts(true);
            setTopicFilter(null);
            setSelectedStatus("feeds");
            setFeedMode(mode);
          }}
          onLoadMore={() => void loadMorePosts()}
          onLike={(postId) => void handleLikeToggle(postId)}
          onRepost={(postId) => {
            const post = posts.find((item) => item.id === postId);
            if (post?.reposted) void handleRepostToggle(postId);
            else handleShare(postId);
          }}
          onSave={(postId) => void handleSaveToggle(postId)}
          onShare={(postId) => void handleShare(postId)}
          expandedComments={expandedComments}
          onToggleComments={(postId) =>
            setExpandedComments((current) => ({
              ...current,
              [postId]: !current[postId],
            }))
          }
          commentDrafts={commentDrafts}
          onCommentDraftChange={handleCommentDraftChange}
          onAddComment={(postId) => void handleAddComment(postId)}
          composerText={composerText}
          onComposerTextChange={setComposerText}
          composerMediaUrl={composerMediaUrl}
          composerMediaType={composerMediaType}
          onSelectMedia={handleSelectMedia}
          creatingPost={creatingPost}
          postError={feedError}
          onCreatePost={handleCreatePost}
          suggestedPeople={followUsers.map((person) => ({
            id: person.id,
            name: person.fullName,
            avatarUrl: person.avatarUrl ?? undefined,
            role: person.role,
            reason: person.reason,
          }))}
          loadingSuggestions={loadingUsers}
          onFollowSuggestion={(userId) => handleFollowToggle(userId, false)}
        />
      </div>
      <div className="hidden sm:contents">
      {/*  Header */}
      <div className="relative flex flex-col sm:flex-row justify-center items-center gap-2 mb-3 shrink-0">
        <p
          className="static sm:absolute sm:left-3 text-[#0A0332]"
          style={{ fontSize: 28, fontWeight: "var(--font-weight-bold)" }}
        >
          {selectedStatus === "happening"
            ? "Happening now"
            : selectedStatus === "suggested"
              ? "Suggested for you"
              : "Feeds"}
        </p>
        <div className="flex gap-10 sm:gap-15">
          {["For you", "Following", "Latest", "Live"].map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => {
                if (!currentUser && tab !== "Latest") {
                  setActionError("Sign in or create an account to view personalized feeds.");
                  return;
                }
                setSelectedStatus(tab === "Live" ? "happening" : "feeds");
                if (tab !== "Live") {
                  const nextMode =
                    tab === "For you"
                      ? "for-you"
                      : tab === "Following"
                        ? "following"
                        : "latest";
                  if (nextMode !== feedMode || topicFilter) {
                    postRequest.current++;
                    setPosts([]);
                    setLoadingPosts(true);
                    setTopicFilter(null);
                    setFeedMode(nextMode);
                  }
                }
              }}
              aria-pressed={
                tab === "Live"
                  ? selectedStatus === "happening"
                  : selectedStatus === "feeds" &&
                    !topicFilter &&
                    feedMode ===
                      (tab === "For you"
                        ? "for-you"
                        : tab === "Following"
                          ? "following"
                          : "latest")
              }
              className="font-bold text-xs cursor-pointer aria-pressed:text-[#1900FF] aria-pressed:underline transition-all duration-200 hover:text-[#1900FF] hover:-translate-y-0.5 active:scale-95 select-none"
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
      {feedError && (
        <p
          role="status"
          className="mb-2 shrink-0 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {feedError}{" "}
          <button
            type="button"
            className="font-bold underline"
            onClick={() => {
              setLoadingPosts(true);
              void refreshPosts();
            }}
          >
            Retry
          </button>
        </p>
      )}

      {actionError && (
        <p role="alert" className="mb-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {actionError}
          <button
            type="button"
            className="ml-2 font-bold underline"
            onClick={() => setActionError("")}
          >
            Dismiss
          </button>
        </p>
      )}
      {actionMessage && (
        <p role="status" className="mb-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {actionMessage}
          <button
            type="button"
            className="ml-2 font-bold underline"
            onClick={() => setActionMessage("")}
          >
            Dismiss
          </button>
        </p>
      )}

      {discoveryError && (
        <p role="alert" className="mb-2 text-sm text-rose-700">
          {discoveryError}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => void refreshDiscovery()}
          >
            Retry
          </button>
        </p>
      )}
      {/* Main Column Grid Container */}
      <div className="mobile-feeds-grid grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 overflow-hidden">
        {/* Left Side & Main Content Wrapper */}
        <div className="mobile-feeds-content lg:col-span-10 grid grid-cols-1 lg:grid-cols-12 gap-3 h-full overflow-hidden">
          {/* 1. LEFT SIDEBAR (Scrolls independently) */}
          <div
            className={`lg:col-span-3 space-y-4 pr-1 ${scrollableColumnClass}`}
          >
            {/* User Profile Card */}
            <div className="bg-color1 border border-color1 rounded-xl overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
              <div className="w-full flex flex-col relative pb-2 group cursor-pointer">
                <img
                  src={Images[5]}
                  alt=""
                  className="w-[94%] mt-2 rounded-lg h-12 object-cover self-center transition-transform duration-300 group-hover:scale-105"
                />
                <div className="flex flex-col justify-center border-b border-color1 pt-5 pb-2">
                  <p className="text-xs text-center font-medium">
                    {currentUser?.fullName ?? "Loading profile..."}
                  </p>
                  <p className="text-[10px] text-center text-gray-500">
                    @
                    {(currentUser?.fullName ?? "user")
                      .trim()
                      .toLowerCase()
                      .replace(/\s+/g, "")}
                  </p>
                </div>
                <div className="bg-white h-11 w-11 rounded-full absolute left-1/2 -translate-x-1/2 top-7 flex justify-center items-center shadow-sm transition-transform duration-300 group-hover:scale-110">
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarImage
                      src={normalizeMediaUrl(currentUser?.avatarUrl)}
                      alt="Your profile picture"
                    />
                    <AvatarFallback>
                      {currentUser?.fullName
                        ?.split(" ")
                        .map((name) => name[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </div>

              <div className="flex justify-center gap-10 items-center h-10 px-2">
                <div className="flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95">
                  <p className="font-extrabold text-[10px]">{posts.length}</p>
                  <p className="text-[10px] font-light">Post</p>
                </div>
                <div className="flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95">
                  <p className="font-extrabold text-[10px]">
                    {formatCompactCount(currentUser?.followerCount ?? 0)}
                  </p>
                  <p className="text-[10px] font-light">Followers</p>
                </div>
                <div className="flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-110 active:scale-95">
                  <p className="font-extrabold text-[10px]">
                    {formatCompactCount(currentUser?.followingCount ?? 0)}
                  </p>
                  <p className="text-[10px] font-light">Following</p>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="bg-color1 border border-color1 rounded-xl pb-3 min-h-48">
              <div className="h-12 border-b border-color1 p-2 flex items-center">
                <p className="text-lg font-bold text-[#0A0332]">Tabs</p>
              </div>
              <div className="space-y-1 px-2 mt-2">
                {[
                  {
                    link: "/home",
                    icon: HomeBrokenIcon,
                    label: "Home",
                    action: "navigate",
                  },
                  {
                    link: "/dashboard/discovery",
                    icon: DiscoverOutlinedIcon,
                    label: "Discover",
                    action: "navigate",
                  },
                  {
                    link: "/dashboard/saveds",
                    icon: SaveIcon,
                    label: "Saved",
                    action: "navigate",
                  },
                  {
                    link: "add-post",
                    icon: PlusIcon,
                    label: "Add Post",
                    action: "composer",
                  },
                  {
                    link: "/dashboard/messages",
                    icon: CommentOutlineIcon,
                    label: "Chats",
                    action: "navigate",
                  },
                ].map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.action === "composer") {
                          setSelectedStatus("feeds");
                          window.requestAnimationFrame(() => {
                            composerInputRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "center",
                            });
                            composerInputRef.current?.focus();
                          });
                        } else {
                          navigate(item.link);
                        }
                      }}
                      key={idx}
                      className="flex items-center w-full gap-2 p-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/5 hover:translate-x-1 active:scale-95"
                    >
                      <Icon
                        height="1em"
                        className="transition-transform duration-200 group-hover:scale-110"
                      />
                      <p className="text-xs">{item.label}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recent feed activity */}
            <div className="bg-color1 border border-color1 rounded-xl pb-3 min-h-48">
              <div className="h-12 border-b border-color1 p-2 flex items-center">
                <p className="text-lg font-bold text-[#0A0332]">
                  Recent in your feed
                </p>
              </div>
              <div className="flex flex-col gap-3 px-2 py-3">
                {posts.slice(0, 4).map((post) => (
                  <a
                    key={post.id}
                    href={`#post-${encodeURIComponent(post.id)}`}
                    className="flex items-center gap-2 rounded-md p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarImage
                        src={normalizeMediaUrl(post.authorAvatarUrl)}
                        alt={`${post.authorName} profile picture`}
                      />
                      <AvatarFallback>
                        {post.authorName
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase() ?? "")
                          .join("") || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 truncate text-[9px]">
                      <span className="font-bold">{post.authorName}</span>
                      <span className="block truncate text-gray-600">
                        {post.message}
                      </span>
                    </span>
                  </a>
                ))}
                {!posts.length && (
                  <p className="text-xs text-gray-500">No recent posts yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* 2. MAIN FEED CONTENT (Scrolls independently) */}
          {selectedStatus === "feeds" ? (
            <div
              className={`lg:col-span-9 flex flex-col gap-4 pr-1 ${scrollableColumnClass}`}
            >
              {topicFilter && (
                <div className="flex items-center justify-between rounded-xl bg-[#F3F7FF] p-3">
                  <h2 className="font-bold">Posts about {topicFilter.title}</h2>
                  <button
                    type="button"
                    className="text-sm text-[#1900FF]"
                    onClick={() => {
                      postRequest.current++;
                      setTopicFilter(null);
                      setPosts([]);
                      setLoadingPosts(true);
                    }}
                  >
                    Clear topic
                  </button>
                </div>
              )}
              {/* Create Post Widget */}
              <div className="min-h-20 border rounded-2xl border-color1 py-2 px-3 sm:px-5 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 shrink-0">
                <div className="flex items-center gap-2 sm:gap-4 rounded-2xl">
                  <Avatar className="h-8 w-8 shrink-0 transition-transform duration-200 hover:scale-110 cursor-pointer">
                    <AvatarImage
                      src={normalizeMediaUrl(currentUser?.avatarUrl)}
                      alt="Your profile picture"
                    />
                    <AvatarFallback>
                      {currentUser?.fullName
                        ?.split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() ?? "")
                        .join("") || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-[#DCDFE5] w-full min-h-8 flex rounded-2xl px-4 sm:px-7 items-center relative transition-all duration-200 focus-within:ring-2 focus-within:ring-[#1900FF]/40 focus-within:bg-white">
                    <textarea
                      ref={composerInputRef}
                      value={composerText}
                      onChange={(event) => setComposerText(event.target.value)}
                      rows={1}
                      placeholder="Share something......"
                      className="w-full bg-transparent text-xs text-gray-600 placeholder:text-gray-600 resize-none outline-none py-2"
                    />
                  </div>
                </div>

                {availableTopics.length > 0 && (
                  <fieldset className="mt-3">
                    <legend className="mb-2 text-xs text-gray-600">
                      Add topics (up to 5)
                    </legend>
                    <TopicChoices
                      topics={availableTopics}
                      selected={composerTopics}
                      onChange={setComposerTopics}
                      max={5}
                    />
                  </fieldset>
                )}
                {composerMediaUrl && (
                  <div className="mt-3 rounded-xl overflow-hidden border border-color1 bg-white p-2">
                    {composerMediaType === "image" ? (
                      <img
                        src={composerMediaUrl}
                        alt="Selected post preview"
                        className="h-auto max-h-72 w-full rounded-lg object-contain"
                      />
                    ) : (
                      <video
                        src={composerMediaUrl}
                        controls
                        className="h-auto max-h-72 w-full rounded-lg bg-black object-contain"
                      />
                    )}
                  </div>
                )}

                <div className="flex justify-end mt-2">
                  <div className="w-full sm:w-[95%] flex flex-wrap justify-between items-center gap-2">
                    <div className="flex flex-wrap gap-1 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectMedia("image")}
                        className="flex gap-1 sm:gap-2 items-center py-1.5 px-2 rounded-lg transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/5 hover:-translate-y-0.5 active:scale-95"
                      >
                        <ImageIcon height="1em" />
                        <span className="text-xs font-bold">Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectMedia("video")}
                        className="flex gap-1 sm:gap-2 items-center py-1.5 px-2 rounded-lg transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/5 hover:-translate-y-0.5 active:scale-95"
                      >
                        <VideoOutlineIcon height="1em" />
                        <span className="text-xs font-bold">Video</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <GlobeIcon height="1em" />
                      <span className="text-xs text-gray-600">
                        Public community
                      </span>
                      <button
                        type="button"
                        onClick={handleCreatePost}
                        disabled={
                          creatingPost ||
                          (!composerText.trim() && !composerMediaFile)
                        }
                        className="bg-[#1900FF] text-white text-xs font-bold px-4 py-2 rounded-full hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {creatingPost ? "Posting..." : "Post"}
                      </button>
                    </div>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={composerMediaType === "video" ? "video/*" : "image/*"}
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              <p className="text-xs text-gray-500">
                {topicFilter
                  ? "Latest posts in this topic"
                  : feedMode === "for-you"
                    ? "Selected from your interests, follows and community activity"
                    : feedMode === "following"
                      ? "Latest posts from people you follow"
                      : "Latest community posts"}
              </p>

              {/* Feed Posts */}
              {loadingPosts ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="space-y-4 rounded-2xl border border-color1 px-3 py-4"
                    >
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-8 w-8 rounded-full" />
                        <div className="space-y-2">
                          <Skeleton className="h-2.5 w-36" />
                          <Skeleton className="h-2 w-20" />
                        </div>
                      </div>
                      <Skeleton className="h-3 w-4/5" />
                      <Skeleton className="h-48 w-full rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : visiblePosts.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-color1 p-6 text-center text-sm text-slate-500">
                  {searchTerm
                    ? `No posts match “${feedSearch.trim()}” in the posts loaded so far.`
                    : topicFilter
                    ? "No posts in this topic yet."
                    : feedMode === "following"
                      ? "No posts from people you follow yet. Explore Suggested for you to find people."
                      : "No posts yet. Share the first update."}
                </p>
              ) : (
                visiblePosts.map((post) => (
                  <div
                    key={post.feedItemId ?? post.id}
                    id={
                      post.repostedBy
                        ? `feed-${encodeURIComponent(post.feedItemId ?? post.id)}`
                        : `post-${post.id}`
                    }
                    className="min-h-44 scroll-mt-4 rounded-2xl border border-color1 px-3 py-4 space-y-3 transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 shrink-0"
                  >
                    {post.repostedBy && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <Avatar className="h-7 w-7">
                          <AvatarImage
                            src={normalizeMediaUrl(post.repostedBy.avatarUrl)}
                            alt={`${post.repostedBy.fullName} profile picture`}
                          />
                          <AvatarFallback>
                            {post.repostedBy.fullName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0]?.toUpperCase() ?? "")
                              .join("") || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <RepostIcon height="1em" />
                        <span>
                          {post.repostedBy.fullName} reposted · {post.createdAt}
                        </span>
                      </div>
                    )}
                    {post.shareComment && (
                      <p className="text-sm whitespace-pre-wrap">{post.shareComment}</p>
                    )}
                    <div
                      className={
                        post.repostedBy
                          ? "rounded-xl border border-slate-200 bg-white p-3"
                          : ""
                      }
                    >
                    {post.reason && (
                      <p className="text-xs text-[#1900FF]">{post.reason}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {post.topics?.map((topic) => (
                        <button
                          key={topic.slug}
                          type="button"
                          onClick={() => openTopic(topic)}
                          className="text-xs text-[#1900FF] hover:underline"
                        >
                          #{topic.title}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex gap-3">
                        <Avatar className="h-8 w-8 shrink-0 transition-transform duration-200 hover:scale-110 cursor-pointer">
                          <AvatarImage
                            src={normalizeMediaUrl(post.authorAvatarUrl)}
                            alt={`${post.authorName} profile picture`}
                          />
                          <AvatarFallback>
                            {post.authorName
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((part) => part[0]?.toUpperCase() ?? "")
                              .join("") || "U"}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-xs font-semibold">
                            {post.authorName}{" "}
                            <span className="text-[10px] text-[#656565] font-normal">
                              {post.authorHandle} {post.repostedBy
                                ? post.originalCreatedAt ?? post.createdAt
                                : post.createdAt}
                            </span>
                          </p>
                          <p className="text-xs mt-2">{post.message}</p>
                        </div>
                      </div>
                      <div className="relative shrink-0">
                        <button
                          type="button"
                          aria-label={`More actions for ${post.authorName}'s post`}
                          aria-expanded={openPostMenu === post.id}
                          onClick={() =>
                            setOpenPostMenu((current) =>
                              current === post.id ? null : post.id,
                            )
                          }
                          className="rounded-full p-2 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                        >
                        <ThreeDotsIcon
                          height="1em"
                        />
                        </button>
                        {openPostMenu === post.id && (
                          <div className="absolute right-0 z-10 mt-1 flex min-w-40 flex-col rounded-xl border border-color1 bg-white p-1 shadow-lg">
                            <button
                              type="button"
                              onClick={() => void copyPostLink(post.id)}
                              className="rounded-lg px-3 py-2 text-left text-xs hover:bg-[#F3F7FF]"
                            >
                              Copy post link
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenPostMenu(null);
                                void handleSaveToggle(post.id);
                              }}
                              className="rounded-lg px-3 py-2 text-left text-xs hover:bg-[#F3F7FF]"
                            >
                              {post.saved ? "Remove from saved" : "Save post"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {post.mediaType === "image" && post.mediaUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl bg-black/5">
                        <img
                          src={post.mediaUrl}
                          className="h-auto max-h-[75vh] w-full rounded-xl object-contain"
                          alt="Post media"
                        />
                      </div>
                    )}

                    {post.mediaType === "video" && post.mediaUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl bg-black">
                        <video
                          src={post.mediaUrl}
                          controls
                          className="h-auto max-h-[75vh] w-full rounded-xl object-contain"
                        />
                      </div>
                    )}

                    <div className="h-10 flex flex-wrap gap-4 sm:gap-14 items-center">
                      <button
                        type="button"
                        aria-label={post.liked ? "Unlike post" : "Like post"}
                        aria-pressed={post.liked}
                        onClick={() => void handleLikeToggle(post.id)}
                        className="flex gap-1.5 items-center cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 active:scale-90"
                      >
                        <LikeIcon
                          height="1em"
                          color={post.liked ? "#ef4444" : "#6b7280"}
                          className="transition-transform duration-200 group-hover:scale-125"
                        />
                        <p
                          className={`text-[10px] font-bold transition-colors ${
                            post.liked
                              ? "text-red-500"
                              : "group-hover:text-red-500"
                          }`}
                        >
                          {formatCompactCount(post.likes)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Show comments for ${post.authorName}'s post`}
                        aria-expanded={Boolean(expandedComments[post.id])}
                        onClick={() =>
                          setExpandedComments((current) => ({
                            ...current,
                            [post.id]: !current[post.id],
                          }))
                        }
                        className="flex gap-1.5 items-center cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 active:scale-90"
                      >
                        <MessageRoundIcon
                          height="1em"
                          className="transition-transform duration-200 group-hover:scale-125"
                        />
                        <p className="text-[10px] font-bold transition-colors group-hover:text-blue-500">
                          {formatCompactCount(post.comments.length)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={post.reposted ? "Undo repost" : "Repost"}
                        aria-pressed={post.reposted}
                        onClick={() =>
                          post.reposted
                            ? void handleRepostToggle(post.id)
                            : handleShare(post.id)
                        }
                        className="flex gap-1.5 items-center cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 active:scale-90"
                      >
                        <RepostIcon
                          height="1em"
                          color={post.reposted ? "#16a34a" : "#6b7280"}
                          className="transition-transform duration-200 group-hover:scale-125"
                        />
                        <p
                          className={`text-[10px] font-bold transition-colors ${
                            post.reposted
                              ? "text-green-500"
                              : "group-hover:text-green-500"
                          }`}
                        >
                          {formatCompactCount(post.reposts)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={post.saved ? "Remove saved post" : "Save post"}
                        aria-pressed={post.saved}
                        onClick={() => void handleSaveToggle(post.id)}
                        className="flex gap-1.5 items-center cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 active:scale-90"
                      >
                        <SaveAddIcon
                          height="1em"
                          color={post.saved ? "#f59e0b" : "#6b7280"}
                          className="transition-transform duration-200 group-hover:scale-125"
                        />
                        <p
                          className={`text-[10px] font-bold transition-colors ${
                            post.saved
                              ? "text-yellow-500"
                              : "group-hover:text-yellow-500"
                          }`}
                        >
                          {formatCompactCount(post.saves)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label="Share post"
                        onClick={() => void handleShare(post.id)}
                        className="flex gap-1.5 items-center cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5 active:scale-90"
                      >
                        <ShareOutlineIcon
                          height="1em"
                          className="transition-transform duration-200 group-hover:scale-125"
                        />
                        <span className="text-[10px] font-bold transition-colors group-hover:text-purple-500">
                          Share
                        </span>
                      </button>
                    </div>

                    {post.comments.length > 0 && (
                      <div className="space-y-2 rounded-xl bg-[#F5F6F8] p-2">
                        {(!expandedComments[post.id]
                          ? post.comments.slice(-2)
                          : post.comments
                        ).map((comment) => (
                          <div
                            key={comment.id}
                            className="flex gap-2 items-start"
                          >
                            <Avatar className="h-6 w-6 shrink-0">
                              <AvatarImage
                                src={normalizeMediaUrl(comment.authorAvatarUrl)}
                                alt={`${comment.authorName} profile picture`}
                              />
                              <AvatarFallback className="text-[8px]">
                                {comment.authorName
                                  .split(" ")
                                  .map((part) => part[0])
                                  .slice(0, 2)
                                  .join("")
                                  .toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="text-[9px] font-semibold">
                                {comment.authorName}
                              </p>
                              <p className="text-[9px] text-gray-600 wrap-break-word">
                                {comment.body}
                              </p>
                            </div>
                          </div>
                        ))}
                        {post.comments.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedComments((current) => ({
                                ...current,
                                [post.id]: !current[post.id],
                              }))
                            }
                            className="text-xs font-semibold text-[#1900FF] hover:underline"
                          >
                            {expandedComments[post.id]
                              ? "Show fewer comments"
                              : `View all ${post.comments.length} comments`}
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex gap-3 items-center">
                      <Avatar className="h-8 w-8 shrink-0 transition-transform duration-200 hover:scale-110 cursor-pointer">
                        <AvatarImage
                          src={normalizeMediaUrl(currentUser?.avatarUrl)}
                          alt="Your profile picture"
                        />
                        <AvatarFallback>
                          {currentUser?.fullName
                            ?.split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0]?.toUpperCase() ?? "")
                            .join("") || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="w-full relative">
                        <input
                          value={commentDrafts[post.id] ?? ""}
                          onChange={(event) =>
                            handleCommentDraftChange(
                              post.id,
                              event.target.value,
                            )
                          }
                          className="bg-[#DCDFE5] h-9 w-full rounded-2xl text-xs text-[#656565] flex items-center pl-4 pr-9 outline-none transition-all duration-200 focus:ring-2 focus:ring-[#1900FF]/40 focus:bg-white"
                          placeholder="Write a comment"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddComment(post.id)}
                          className="absolute right-2 top-1.5 rounded-full bg-[#1900FF] px-2 py-1 text-[9px] font-bold text-white transition-all hover:brightness-110 active:scale-95"
                        >
                          Post
                        </button>
                      </div>
                    </div>
                    </div>
                  </div>
                ))
              )}
              {hasMorePosts && (
                <button
                  type="button"
                  onClick={() => void loadMorePosts()}
                  disabled={loadingMorePosts}
                  className="self-center rounded-full border border-[#1900FF] px-5 py-2 text-sm font-bold text-[#1900FF] transition-colors hover:bg-[#1900FF] hover:text-white disabled:cursor-wait disabled:opacity-60"
                >
                  {loadingMorePosts ? "Loading posts..." : "Load more posts"}
                </button>
              )}
            </div>
          ) : (
            <div
              className={`lg:col-span-9 flex flex-col gap-4 pr-1 ${scrollableColumnClass}`}
            >
              <section className="rounded-2xl bg-linear-to-br from-[#1900FF] to-[#5144ff] p-5 text-white sm:p-7">
                <h1 className="text-2xl font-extrabold">
                  {selectedStatus === "suggested"
                    ? "Suggested for you"
                    : "Happening now"}
                </h1>
                <p className="mt-2 text-sm text-white/85">
                  {selectedStatus === "suggested"
                    ? "Discover people and conversations based on your interests and community activity."
                    : "Explore conversations people have joined in the last 24 hours."}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedStatus("feeds")}
                  className="mt-4 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1900FF]"
                >
                  Back to feeds
                </button>
              </section>
              {selectedStatus === "suggested" && (
                <section className="rounded-2xl border border-color1 bg-white p-5">
                  <h2 className="mb-2 font-bold">Your interests</h2>
                  <p className="mb-3 text-xs text-gray-500">
                    Choose topics to personalise your suggestions. You can
                    change these anytime.
                  </p>
                  <TopicChoices
                    topics={availableTopics}
                    selected={interests}
                    onChange={setInterests}
                    max={8}
                    disabled={savingInterests}
                  />
                  <button
                    type="button"
                    onClick={() => void saveInterests()}
                    disabled={
                      !preferencesLoaded ||
                      savingInterests ||
                      [...interests].sort().join() ===
                        [...savedInterests].sort().join()
                    }
                    className="mt-3 rounded-full bg-[#1900FF] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {savingInterests ? "Saving…" : "Save interests"}
                  </button>
                  {preferenceMessage && (
                    <p role="status" className="mt-2 text-xs">
                      {preferenceMessage}
                    </p>
                  )}
                  {!preferencesLoaded && (
                    <button
                      type="button"
                      onClick={() => void loadPreferences()}
                      className="ml-3 text-xs underline"
                    >
                      Retry loading interests
                    </button>
                  )}
                </section>
              )}
              <section className="rounded-2xl border border-color1 bg-white p-5">
                <h2 className="mb-3 font-bold">
                  {selectedStatus === "suggested"
                    ? "Topics you might like"
                    : "Trending conversations"}
                </h2>
                {loadingUsers ? (
                  <div role="status" aria-label="Loading topics" className="space-y-2">
                    {[0, 1, 2].map((item) => <Skeleton key={item} className="h-10 w-full rounded-xl" />)}
                  </div>
                ) : (
                  <TopicCards
                    topics={
                      selectedStatus === "suggested"
                        ? suggestedTopics
                        : trendingTopics
                    }
                    onTopic={openTopic}
                    empty={
                      selectedStatus === "suggested"
                        ? "No tagged conversations yet. Add topics when you post."
                        : "No trending conversations yet. Browse the latest community updates below."
                    }
                  />
                )}
              </section>
              {selectedStatus === "suggested" && (
                <section className="rounded-2xl border border-color1 bg-white p-5">
                  <h2 className="mb-3 font-bold">People to follow</h2>
                  {loadingUsers ? (
                    <div role="status" aria-label="Loading suggested people" className="space-y-3">
                      {[0, 1, 2].map((item) => <div key={item} className="flex items-center gap-2"><Skeleton className="h-9 w-9 rounded-full" /><Skeleton className="h-3 flex-1" /><Skeleton className="h-7 w-16 rounded-lg" /></div>)}
                    </div>
                  ) : (
                    <SuggestedPeople
                      people={followUsers}
                      pending={pendingFollows}
                      onFollow={handleFollowToggle}
                    />
                  )}
                </section>
              )}
              <section className="rounded-2xl border border-color1 bg-white p-5">
                <h2 className="mb-3 font-bold">
                  {selectedStatus === "suggested"
                    ? "Conversations for you"
                    : "Latest community updates"}
                </h2>
                {loadingUsers ? (
                  <div role="status" aria-label="Loading discovery posts" className="space-y-3">
                    {[0, 1].map((item) => <div key={item} className="rounded-xl border p-3"><Skeleton className="h-3 w-32" /><Skeleton className="mt-3 h-3 w-full" /><Skeleton className="mt-2 h-3 w-4/5" /></div>)}
                  </div>
                ) : (
                  <DiscoveryPosts
                    posts={
                      selectedStatus === "suggested"
                        ? suggestedPosts
                        : latestPosts
                    }
                    onTopic={openTopic}
                  />
                )}
              </section>
            </div>
          )}
        </div>

        {/* 3. RIGHT SIDEBAR (Scrolls independently) */}
        <div
          className={`lg:col-span-2 space-y-4 pr-1 ${scrollableColumnClass}`}
        >
          {/* Search Bar Block */}
          <div className="rounded-2xl mt-1 ml-0.5 h-10 sm:h-12 relative transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-[#1900FF]/40 focus-within:shadow-md focus-within:-translate-y-0.5 group">
            <SearchIcon className="absolute top-2.5 sm:top-3 left-3 h-5 w-5 sm:h-6 sm:w-6 text-gray-500 transition-transform duration-200 group-hover:scale-110 group-focus-within:scale-110 group-focus-within:text-[#1900FF]" />
            <input
              type="search"
              aria-label="Search loaded feed posts"
              value={feedSearch}
              onChange={(event) => setFeedSearch(event.target.value)}
              placeholder="Search loaded posts"
              className="bg-color3 h-full w-full rounded-2xl text-xs pl-9 sm:pl-10 pr-3 sm:pr-4 outline-none transition-all duration-200 focus:bg-white dark:focus:bg-black/20"
            />
          </div>
          {feedSearch.trim() && (
            <p className="-mt-3 px-1 text-[10px] text-gray-500">
              Showing {visiblePosts.length} matches in {posts.length} loaded
              posts.
            </p>
          )}

          {/* Subscribe to Premium Banner Block */}
          <div className="h-28 overflow-hidden rounded-2xl px-4 py-3 bg-[#FF9001] cursor-pointer transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] group">
            <p className="text-white font-bold transition-transform duration-200 group-hover:translate-x-0.5">
              Subscribe to Premium
            </p>
            <p className="text-xs text-white/90 line-clamp-3">
              Lorem ipsum dolor sit amet consectetur adipisicing elit. Nesciunt
              consectetur, doloremque perspiciatis suscipit id nostrum
            </p>
          </div>
          <div className="bg-color1 border border-color1 rounded-xl pb-3 min-h-48">
            <button
              type="button"
              onClick={() => setSelectedStatus("suggested")}
              className="h-12 w-full border-b border-color1 p-2 flex items-center justify-between text-left"
            >
              <span className="text-lg font-bold">Suggested for you</span>
              <span className="text-[10px] font-bold text-[#1900FF]">
                Explore
              </span>
            </button>
            <div className="flex flex-col gap-3 px-2 py-3">
              {!suggestedTopics.length && (
                loadingUsers ? <div role="status" aria-label="Loading topics" className="space-y-2">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 w-full" />)}</div> : <p className="text-xs text-gray-500">Explore and choose your interests.</p>
              )}
              {suggestedTopics.slice(0, 3).map((item) => (
                <button
                  type="button"
                  key={item.slug}
                  onClick={() => openTopic(item)}
                  className="w-full rounded-md p-1 text-left transition-all duration-200 hover:bg-black/5 hover:translate-x-1 dark:hover:bg-white/5"
                >
                  <p className="text-[8px] text-gray-500">{item.reason}</p>
                  <p className="text-[10px] font-bold">{item.title}</p>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedStatus("suggested")}
                className="text-left font-bold text-[10px] text-[#1900FF] transition-all duration-200 hover:opacity-75 hover:translate-x-0.5"
              >
                See more
              </button>
            </div>
          </div>

          <div className="bg-color1 border border-color1 rounded-xl pb-3 min-h-48">
            <button
              type="button"
              onClick={() => setSelectedStatus("happening")}
              className="h-12 w-full border-b border-color1 p-2 flex items-center justify-between text-left"
            >
              <span className="text-lg font-bold">What is happening</span>
              <span className="text-[10px] font-bold text-[#1900FF]">
                Explore
              </span>
            </button>
            <div className="flex flex-col gap-3 px-2 py-3">
              {!trendingTopics.length && (
                loadingUsers ? <div role="status" aria-label="Loading trends" className="space-y-2">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 w-full" />)}</div> : <p className="text-xs text-gray-500">No trending conversations yet.</p>
              )}
              {trendingTopics.slice(0, 3).map((item) => (
                <button
                  type="button"
                  key={item.slug}
                  onClick={() => openTopic(item)}
                  className="w-full rounded-md p-1 text-left transition-all duration-200 hover:bg-black/5 hover:translate-x-1 dark:hover:bg-white/5"
                >
                  <p className="text-[8px] text-gray-500">
                    {item.participants} participants · Last 24 hours
                  </p>
                  <p className="text-[10px] font-bold">{item.title}</p>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedStatus("happening")}
                className="text-left font-bold text-[10px] text-[#1900FF] transition-all duration-200 hover:opacity-75 hover:translate-x-0.5"
              >
                See more
              </button>
            </div>
          </div>

          <div className="bg-color1 border border-color1 rounded-xl pb-3 min-h-48">
            <div className="h-12 border-b border-color1 p-2 flex items-center">
              <p className="text-lg font-bold">Who to follow</p>
            </div>
            <div className="flex flex-col gap-3 px-2 py-3">
              {loadingUsers ? (
                <div role="status" aria-label="Loading people to follow" className="space-y-3">{[0, 1, 2].map((item) => <div key={item} className="flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-full" /><Skeleton className="h-3 flex-1" /><Skeleton className="h-6 w-14 rounded-lg" /></div>)}</div>
              ) : followUsers.length > 0 ? (
                followUsers.slice(0, 9).map((person) => (
                  <div
                    key={person.id}
                    className="flex items-center justify-between gap-1 p-1 rounded-md transition-all duration-200 hover:bg-black/5 dark:hover:bg-white/5 hover:translate-x-0.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar className="h-8 w-8 shrink-0 transition-transform duration-200 hover:scale-110 cursor-pointer">
                        <AvatarImage
                          src={normalizeMediaUrl(person.avatarUrl)}
                          alt={`${person.fullName} profile picture`}
                        />
                        <AvatarFallback>
                          {person.fullName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0]?.toUpperCase() ?? "")
                            .join("") || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="truncate">
                        <p className="text-[8px] font-bold truncate">
                          {person.fullName}
                        </p>
                        <p className="text-[7px]">
                          {person.role === "counsellor"
                            ? "Counsellor"
                            : "Community member"}
                        </p>
                      </div>
                    </div>
                    <button
                      disabled={pendingFollows.includes(person.id)}
                      onClick={() =>
                        handleFollowToggle(
                          person.id,
                          Boolean(person.isFollowing),
                        )
                      }
                      className={`text-[9px] font-bold py-1 px-2 rounded-lg shrink-0 cursor-pointer transition-all duration-200 hover:brightness-110 hover:-translate-y-0.5 active:scale-90 shadow-sm hover:shadow ${
                        person.isFollowing
                          ? "bg-white text-[#1900FF] border border-[#1900FF]"
                          : "text-white bg-[#1900FF]"
                      }`}
                    >
                      {person.isFollowing ? "Following" : "Follow"}
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-gray-500">
                  No users available to follow.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>
      <MobileBottomNav />
      {sharePostId && postToShare && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 p-3 sm:items-center"
          onClick={() => setSharePostId(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-post-title"
            className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h2 id="share-post-title" className="text-lg font-bold text-[#0A0332]">
                Share to feed
              </h2>
              <button
                type="button"
                aria-label="Close share dialog"
                onClick={() => setSharePostId(null)}
                className="rounded-full px-2 py-1 text-xl text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
            <div className="mb-3 flex items-center gap-2">
              <Avatar className="h-9 w-9">
                <AvatarImage src={normalizeMediaUrl(currentUser?.avatarUrl)} />
                <AvatarFallback>
                  {currentUser?.fullName
                    ?.split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? "")
                    .join("") || "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">{currentUser?.fullName ?? "You"}</p>
                <p className="text-xs text-slate-500">Sharing to your feed</p>
              </div>
            </div>
            <textarea
              autoFocus
              maxLength={4000}
              value={shareComment}
              onChange={(event) => setShareComment(event.target.value)}
              placeholder="Say something about this..."
              rows={3}
              className="mb-3 w-full resize-none rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-[#1900FF]"
            />
            <div className="overflow-hidden rounded-xl border border-slate-200">
              {postToShare.mediaUrl && (
                postToShare.mediaType === "video" ? (
                  <video
                    src={normalizeMediaUrl(postToShare.mediaUrl)}
                    controls
                    className="max-h-56 w-full bg-black object-contain"
                  />
                ) : (
                  <img
                    src={normalizeMediaUrl(postToShare.mediaUrl)}
                    alt="Shared post preview"
                    className="max-h-56 w-full object-cover"
                  />
                )
              )}
              <div className="p-3">
                <p className="text-xs font-semibold text-slate-700">
                  {postToShare.authorName} · {postToShare.authorHandle}
                </p>
                <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-slate-800">
                  {postToShare.message}
                </p>
              </div>
            </div>
            {actionError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {actionError}
              </p>
            )}
            <button
              type="button"
              disabled={isSharingPost}
              onClick={() => void publishShare()}
              className="mt-4 w-full rounded-xl bg-[#1900FF] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
            >
              {isSharingPost ? "Sharing…" : "Share now"}
            </button>
          </section>
        </div>
      )}
    </div>
  );
};

export default Feeds;
