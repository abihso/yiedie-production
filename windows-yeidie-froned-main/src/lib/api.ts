export const API_BASE_URL = new URL(
  import.meta.env.VITE_API_URL ??
    (import.meta.env.DEV ? "http://localhost:4000/api" : "/api"),
  window.location.origin,
).href.replace(/\/$/, "");
export const API_ORIGIN = new URL(API_BASE_URL).origin;

export function normalizeMediaUrl(url?: string | null): string | undefined {
  const value = url?.trim();
  if (!value) return undefined;
  if (/^(data|blob):/i.test(value)) return value;

  try {
    const parsed = new URL(value, API_ORIGIN);
    if (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "[::1]"
    ) {
      parsed.protocol = new URL(API_ORIGIN).protocol;
      parsed.host = new URL(API_ORIGIN).host;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}

export type User = {
  id: string;
  fullName: string;
  email: string | null;
  phone?: string | null;
  role: "client" | "counsellor" | "admin";
  avatarUrl?: string | null;
  bio?: string;
  specialties?: string[];
  followerCount?: number;
  followingCount?: number;
  isFollowing?: boolean;
};

export type Counsellor = Pick<
  User,
  "id" | "fullName" | "bio" | "specialties" | "avatarUrl"
>;

export type AvailabilitySlot = {
  id: string;
  counsellorId: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
};

export type Booking = {
  id: string;
  slotId: string;
  clientId: string;
  counsellorId: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  note: string;
  startsAt: string;
  endsAt: string;
  counsellorName: string;
  clientName: string;
};

export type ConversationMember = {
  id: string;
  fullName: string;
  role: string;
  avatarUrl?: string | null;
  membershipRole: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  attachmentName?: string | null;
  attachmentUrl?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  reactions?: { emoji: string; userId: string }[];
};

export type LatestMessage = {
  attachmentName?: string | null;
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
};

export type Conversation = {
  id: string;
  kind: "direct" | "group";
  title: string | null;
  createdBy: string;
  createdAt: string;
  members: ConversationMember[];
  latestMessage: LatestMessage | null;
  inboxState?: "pending" | "accepted" | "dismissed";
  unreadCount?: number;
};

export type CallRoom = {
  id: string;
  conversationId: string | null;
  bookingId: string | null;
  createdBy: string;
  mode: "audio" | "video";
  createdAt: string;
  endedAt: string | null;
};

export type CreateCallInput = {
  conversationId?: string;
  bookingId?: string;
  mode?: "audio" | "video";
};

export type PostComment = {
  id: string;
  body: string;
  createdAt: string;
  author?: {
    id: string;
    fullName: string;
    role: string;
    avatarUrl?: string | null;
  };
};

export type Topic = { slug: string; title: string };
export type DiscoveryTopic = Topic & {
  postCount: number;
  participants?: number;
  reason?: string;
};
export type SuggestedPerson = User & { reason: string };
export type Suggestions = {
  topics: DiscoveryTopic[];
  people: SuggestedPerson[];
  posts: Post[];
};
export type Trends = {
  topics: DiscoveryTopic[];
  posts: Post[];
  windowHours: number;
};
export type FeedMode = "for-you" | "following" | "latest" | "saved";

export type Post = {
  topics?: Topic[];
  reason?: string;
  feedItemId?: string;
  shareComment?: string;
  repostedBy?: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  } | null;
  id: string;
  body: string;
  mediaType?: "image" | "video";
  mediaUrl?: string;
  createdAt: string;
  originalCreatedAt?: string;
  likes?: number;
  liked?: boolean;
  comments?: PostComment[];
  reposts?: number;
  reposted?: boolean;
  saves?: number;
  saved?: boolean;
  author: {
    id: string;
    fullName: string;
    role: string;
    avatarUrl?: string | null;
  };
};

export type PostReport = {
  id: string;
  postId: string;
  reason: string;
  status: "pending" | "dismissed" | "removed";
  createdAt: string;
  reporterId: string;
  reporterName: string;
  body: string;
  mediaType?: "image" | "video" | null;
  mediaUrl?: string | null;
  moderationStatus: "visible" | "removed";
  authorId: string;
  authorName: string;
};

type ApiErrorResponse = {
  error?: { message?: string };
};

async function readResponse<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as
    T | ApiErrorResponse | null;
  if (!response.ok) {
    const message =
      (body as ApiErrorResponse | null)?.error?.message ??
      "Something went wrong.";
    throw Object.assign(new Error(message), { status: response.status });
  }
  return body as T;
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
    credentials: "include",
  });
  const body = await readResponse<{ csrfToken?: unknown } | null>(response);
  if (!body || typeof body.csrfToken !== "string" || !body.csrfToken) {
    throw new Error("The CSRF endpoint did not return a valid token.");
  }
  return body.csrfToken;
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const method = options.method?.toUpperCase() ?? "GET";
  const headers = new Headers(options.headers);
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    headers.set("X-CSRF-Token", await getCsrfToken());
  }
  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
}

async function request<T>(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  const hasBody = typeof options.body !== "undefined" && options.body !== null;
  if (
    hasBody &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const response = await apiFetch(path, { ...options, headers });
  return readResponse<T>(response);
}

export const api = {
  login: (identifier: string, password: string, method?: "email" | "phone") =>
    request<{ user: User; csrfToken: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, method: method ?? (identifier.includes("@") ? "email" : "phone"), password }),
    }).then((body) => {
      window.dispatchEvent(new Event("yiedie:session-change"));
      return body.user;
    }),
  register: (
    fullName: string,
    identifier: string,
    password: string,
    role: User["role"],
    method: "email" | "phone" = "email",
  ) =>
    request<{ user: User; csrfToken: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ fullName, identifier, method, password, role }),
    }).then((body) => {
      window.dispatchEvent(new Event("yiedie:session-change"));
      return body.user;
    }),
  me: () =>
    request<{ user: User; csrfToken: string }>("/auth/me").then(
      (body) => body.user,
    ),
  updateMe: (input: {
    fullName?: string;
    bio?: string;
    specialties?: string[];
  }) =>
    request<{ user: User }>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    }).then((body) => body.user),
  uploadAvatar: (image: File) => {
    const formData = new FormData();
    formData.append("avatar", image);
    return request<{ user: User }>("/users/me/avatar", {
      method: "POST",
      body: formData,
    }).then((body) => body.user);
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/auth/password", {
      method: "PATCH",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  deleteAccount: (password: string) =>
    request<void>("/auth/account", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    }).then(() => {
      window.dispatchEvent(new Event("yiedie:session-change"));
    }),
  user: (id: string) =>
    request<{ user: User }>(`/users/${id}`).then((body) => body.user),
  csrf: getCsrfToken,
  call: (id: string) =>
    request<{ call: CallRoom }>(`/calls/${encodeURIComponent(id)}`),
  createCall: (input: CreateCallInput) =>
    request<{ call: CallRoom }>("/calls", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  callIce: () =>
    request<{ iceServers: RTCIceServer[]; expiresAt: string | null }>(
      "/calls/ice",
    ),
  endCall: (id: string) =>
    request<{ call: CallRoom }>(`/calls/${encodeURIComponent(id)}/end`, {
      method: "POST",
    }),
  users: (search = "", role?: User["role"] | "admin") => {
    const qs = role
      ? `?search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}`
      : `?search=${encodeURIComponent(search)}`;
    return request<{ users: User[] }>(`/users${qs}`);
  },
  updateUserRole: (id: string, role: User["role"] | "admin") =>
    request<{ user: User }>(`/users/${encodeURIComponent(id)}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  counsellors: (search = "") =>
    request<{ counsellors: Counsellor[] }>(
      `/counsellors?search=${encodeURIComponent(search)}`,
    ),
  counsellorAvailability: (counsellorId: string, offset = 0, limit = 20) =>
    request<{ slots: AvailabilitySlot[] }>(
      `/counsellors/${encodeURIComponent(counsellorId)}/availability?offset=${offset}&limit=${limit}`,
    ),
  createAvailability: (startsAt: string, endsAt: string) =>
    request<{ slot: AvailabilitySlot }>("/counsellors/availability", {
      method: "POST",
      body: JSON.stringify({ startsAt, endsAt }),
    }),
  deleteAvailability: (slotId: string) =>
    request<void>(`/counsellors/availability/${encodeURIComponent(slotId)}`, {
      method: "DELETE",
    }),
  bookings: (offset = 0, limit = 20) =>
    request<{ bookings: Booking[] }>(
      `/bookings?offset=${offset}&limit=${limit}`,
    ),
  updateBookingStatus: (id: string, status: Booking["status"]) =>
    request<{ booking: Booking }>(
      `/bookings/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    ),
  createBooking: (slotId: string, note = "") =>
    request<{ booking: Booking }>("/bookings", {
      method: "POST",
      body: JSON.stringify({ slotId, note }),
    }),
  conversations: (offset = 0, limit = 100) =>
    request<{ conversations: Conversation[] }>(
      `/conversations?offset=${offset}&limit=${limit}`,
    ),
  following: (userId: string, offset = 0) =>
    request<{ users: User[] }>(
      `/users/${encodeURIComponent(userId)}/following?limit=100&offset=${offset}`,
    ),
  directConversation: (memberId: string) =>
    request<{ conversation: Conversation }>("/conversations", {
      method: "POST",
      body: JSON.stringify({ kind: "direct", memberIds: [memberId] }),
    }),
  updateInbox: (id: string, state: "accepted" | "dismissed") =>
    request<{ inboxState: Conversation["inboxState"] }>(
      `/conversations/${encodeURIComponent(id)}/inbox`,
      {
        method: "PATCH",
        body: JSON.stringify({ state }),
      },
    ),
  readConversation: (id: string, messageId: string) =>
    request<void>(`/conversations/${encodeURIComponent(id)}/read`, {
      method: "POST",
      body: JSON.stringify({ messageId }),
    }),
  messages: (id: string, before?: string) =>
    request<{ messages: ChatMessage[] }>(
      `/conversations/${encodeURIComponent(id)}/messages?limit=50${before ? `&before=${encodeURIComponent(before)}` : ""}`,
    ),
  sendMessage: (id: string, body: string, file?: File) => {
    if (file) {
      const form = new FormData();
      form.append("body", body);
      form.append("file", file);
      return request<{ message: ChatMessage }>(
        `/conversations/${encodeURIComponent(id)}/messages/attachment`,
        { method: "POST", body: form },
      );
    }
    return request<{ message: ChatMessage }>(
      `/conversations/${encodeURIComponent(id)}/messages`,
      { method: "POST", body: JSON.stringify({ body }) },
    );
  },
  reactToMessage: (id: string, messageId: string, emoji: string) =>
    request<{ active: boolean; userId: string; emoji: string }>(
      `/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/reactions`,
      {
        method: "POST",
        body: JSON.stringify({ emoji }),
      },
    ),
  callHistory: (offset = 0) =>
    request<{ calls: CallRoom[] }>(`/calls?limit=50&offset=${offset}`),
  createGroup: (title: string, memberIds: string[]) =>
    request<{ conversation: Conversation }>("/conversations", {
      method: "POST",
      body: JSON.stringify({ kind: "group", title, memberIds }),
    }),
  renameGroup: (id: string, title: string) =>
    request<{ conversation: Conversation }>(
      `/conversations/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ title }),
      },
    ),
  addGroupMember: (id: string, memberId: string) =>
    request<{ members: ConversationMember[] }>(
      `/conversations/${encodeURIComponent(id)}/members`,
      {
        method: "POST",
        body: JSON.stringify({ memberId }),
      },
    ),
  removeGroupMember: (id: string, memberId: string) =>
    request<void>(
      `/conversations/${encodeURIComponent(id)}/members/${encodeURIComponent(memberId)}`,
      { method: "DELETE" },
    ),
  deleteGroup: (id: string) =>
    request<void>(`/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  posts: (
    options: {
      mode?: FeedMode;
      topic?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options))
      if (value !== undefined) query.set(key, String(value));
    return request<{ posts: Post[] }>(`/posts?${query}`);
  },
  publicPosts: (options: { topic?: string; limit?: number; offset?: number } = {}) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options))
      if (value !== undefined) query.set(key, String(value));
    return request<{ posts: Post[] }>(`/public/posts?${query}`);
  },
  discoveryPreferences: () =>
    request<{ topics: Topic[]; interests: string[] }>("/discovery/preferences"),
  saveInterests: (interests: string[]) =>
    request<{ interests: string[] }>("/discovery/preferences", {
      method: "PATCH",
      body: JSON.stringify({ interests }),
    }),
  suggestions: () => request<Suggestions>("/discovery/suggested"),
  trends: () => request<Trends>("/discovery/trending"),
  likePost: (postId: string) =>
    request<{ liked: boolean; likes: number }>(`/posts/${postId}/like`, {
      method: "POST",
    }),
  commentOnPost: (postId: string, body: string) =>
    request<{ comment: PostComment }>(`/posts/${postId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  repostPost: (postId: string, comment?: string) =>
    request<{ reposted: boolean; reposts: number }>(`/posts/${postId}/repost`, {
      method: "POST",
      ...(comment === undefined ? {} : { body: JSON.stringify({ comment }) }),
    }),
  savePost: (postId: string) =>
    request<{ saved: boolean; saves: number }>(`/posts/${postId}/save`, {
      method: "POST",
    }),
  createPost: (input: {
    topics?: string[];
    body?: string;
    mediaType?: "image" | "video";
    mediaUrl?: string;
    mediaFile?: File | null;
  }) => {
    if (input.mediaFile) {
      const formData = new FormData();
      formData.append("body", input.body ?? "");
      formData.append("topics", JSON.stringify(input.topics ?? []));
      if (input.mediaType) formData.append("mediaType", input.mediaType);
      formData.append("media", input.mediaFile);
      return request<{ post: Post }>("/posts", {
        method: "POST",
        body: formData,
      });
    }

    return request<{ post: Post }>("/posts", {
      method: "POST",
      body: JSON.stringify({
        topics: input.topics ?? [],
        body: input.body ?? "",
        mediaType: input.mediaType ?? null,
        mediaUrl: input.mediaUrl ?? "",
      }),
    });
  },
  followUser: (userId: string) =>
    request<{ following: boolean }>(`/users/${userId}/follow`, {
      method: "POST",
    }),
  unfollowUser: (userId: string) =>
    request<{ following: boolean }>(`/users/${userId}/follow`, {
      method: "DELETE",
    }),
  blockUser: (userId: string) =>
    request<{ blocked: boolean }>(`/users/${userId}/block`, {
      method: "POST",
    }),
  unblockUser: (userId: string) =>
    request<{ blocked: boolean }>(`/users/${userId}/block`, {
      method: "DELETE",
    }),
  muteUser: (userId: string) =>
    request<{ muted: boolean }>(`/users/${userId}/mute`, {
      method: "POST",
    }),
  unmuteUser: (userId: string) =>
    request<{ muted: boolean }>(`/users/${userId}/mute`, {
      method: "DELETE",
    }),
  reportPost: (postId: string, reason = "") =>
    request<{ report: { id: string; postId: string; createdAt: string } }>(
      `/posts/${postId}/report`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  postReports: () => request<{ reports: PostReport[] }>("/admin/post-reports"),
  reviewPostReport: (reportId: string, action: "dismiss" | "remove") =>
    request<{ postId: string; status: "dismissed" | "removed" }>(
      `/admin/post-reports/${reportId}`,
      { method: "PATCH", body: JSON.stringify({ action }) },
    ),
  logout: () =>
    request<void>("/auth/logout", { method: "POST" }).then(() => {
      window.dispatchEvent(new Event("yiedie:session-change"));
    }),
};
