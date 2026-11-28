import { useCallback, useEffect, useRef, useState } from "react";
import { useCalls } from "../calls/call-context";
import { api, type CallRoom, type ChatMessage, type Conversation, type User } from "../../lib/api";

export const REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "👏"];
export const failureMessage = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Please try again.";
export const conversationName = (conversation: Conversation, userId?: string) => conversation.kind === "group"
  ? conversation.title || "Group conversation"
  : conversation.members.find((member) => member.id !== userId)?.fullName || "Conversation";
export const mergeMessages = (messages: ChatMessage[]) => [...new Map(messages.map((message) => [message.id, message])).values()]
  .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));

type Reaction = { conversationId: string; messageId: string; userId: string; emoji: string; active: boolean };

export function useMobileInbox(conversationId: string | null) {
  const { user, socket, connected } = useCalls();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [following, setFollowing] = useState<User[]>([]);
  const [calls, setCalls] = useState<CallRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageError, setMessageError] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [hasMoreCalls, setHasMoreCalls] = useState(false);
  const [loadingCalls, setLoadingCalls] = useState(false);
  const selectedRef = useRef(conversationId);
  const mounted = useRef(false);
  const revision = useRef(0);
  const messagesRevision = useRef(0);
  const olderBusy = useRef(false);
  const callsBusy = useRef(false);
  const readIds = useRef(new Set<string>());

  useEffect(() => {
    mounted.current = true;
    const requests = revision;
    const messageRequests = messagesRevision;
    return () => { mounted.current = false; requests.current++; messageRequests.current++; };
  }, []);

  const refresh = useCallback(async () => {
    const version = ++revision.current;
    try {
      const all: Conversation[] = [];
      let batch: Conversation[];
      do {
        batch = (await api.conversations(all.length)).conversations;
        all.push(...batch);
      } while (batch.length === 100);
      if (mounted.current && version === revision.current) {
        setConversations(all);
        setError("");
      }
    } catch (error) {
      if (mounted.current && version === revision.current) setError(failureMessage(error));
    } finally {
      if (mounted.current && version === revision.current) setLoading(false);
    }
  }, []);

  const refreshCalls = useCallback(async () => {
    if (callsBusy.current) return;
    callsBusy.current = true;
    setLoadingCalls(true);
    try {
      const response = await api.callHistory();
      if (mounted.current) {
        setCalls(response.calls);
        setHasMoreCalls(response.calls.length === 50);
      }
    } catch (error) { if (mounted.current) setError(failureMessage(error)); }
    finally { callsBusy.current = false; if (mounted.current) setLoadingCalls(false); }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    // Start synchronization with the server on session changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    void refreshCalls();
    void (async () => {
      const all: User[] = [];
      let batch: User[];
      do {
        batch = (await api.following(user.id, all.length)).users;
        all.push(...batch);
      } while (batch.length === 100);
      if (active) setFollowing(all);
    })().catch((error) => { if (active) setError(failureMessage(error)); });
    return () => { active = false; };
  }, [user, refresh, refreshCalls]);

  const loadMessages = useCallback(async () => {
    if (!conversationId) return;
    const version = ++messagesRevision.current;
    setLoadingMessages(true);
    setMessageError("");
    try {
      const response = await api.messages(conversationId);
      if (!mounted.current || version !== messagesRevision.current) return;
      setMessages((current) => mergeMessages([...current, ...response.messages]));
      setHasOlder(response.messages.length === 50);
    } catch (error) {
      if (mounted.current && version === messagesRevision.current) setMessageError(failureMessage(error));
    } finally {
      if (mounted.current && version === messagesRevision.current) setLoadingMessages(false);
    }
  }, [conversationId]);

  useEffect(() => {
    selectedRef.current = conversationId;
    messagesRevision.current++;
    // The selected route identifies a different remote message cache.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages([]);
    setHasOlder(false);
    setMessageError("");
    setLoadingMessages(false);
    setLoadingOlder(false);
    olderBusy.current = false;
    void loadMessages();
  }, [conversationId, loadMessages]);

  const applyReaction = useCallback((reaction: Reaction) => {
    if (reaction.conversationId !== selectedRef.current) return;
    setMessages((current) => current.map((message) => {
      if (message.id !== reaction.messageId) return message;
      const reactions = (message.reactions ?? []).filter((item) => item.userId !== reaction.userId || item.emoji !== reaction.emoji);
      if (reaction.active) reactions.push({ userId: reaction.userId, emoji: reaction.emoji });
      return { ...message, reactions };
    }));
  }, []);

  useEffect(() => {
    if (!socket) return;
    const receive = (message: ChatMessage) => {
      if (message.conversationId === selectedRef.current) setMessages((current) => mergeMessages([...current, message]));
      void refresh();
    };
    const changed = () => { void refresh(); };
    const callChanged = () => { void refreshCalls(); };
    const reconnect = () => { changed(); callChanged(); void loadMessages(); };
    const focus = () => { if (!document.hidden) reconnect(); };
    socket.on("message:new", receive);
    socket.on("message:reaction", applyReaction);
    socket.on("conversation:new", changed);
    socket.on("conversation:updated", changed);
    socket.on("connect", reconnect);
    socket.on("call:invited", callChanged);
    socket.on("call:accepted", callChanged);
    socket.on("call:ended", callChanged);
    document.addEventListener("visibilitychange", focus);
    return () => {
      socket.off("message:new", receive);
      socket.off("message:reaction", applyReaction);
      socket.off("conversation:new", changed);
      socket.off("conversation:updated", changed);
      socket.off("connect", reconnect);
      socket.off("call:invited", callChanged);
      socket.off("call:accepted", callChanged);
      socket.off("call:ended", callChanged);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [socket, refresh, refreshCalls, loadMessages, applyReaction]);

  useEffect(() => {
    const latest = messages.at(-1);
    if (!conversationId || !latest || loadingMessages || document.hidden || readIds.current.has(latest.id)) return;
    readIds.current.add(latest.id);
    void api.readConversation(conversationId, latest.id).then(() => {
      if (mounted.current) setConversations((current) => current.map((item) => item.id === conversationId ? { ...item, unreadCount: 0 } : item));
    }).catch(() => { readIds.current.delete(latest.id); });
  }, [messages, conversationId, loadingMessages]);

  async function loadOlder() {
    const oldest = messages[0];
    if (!conversationId || !oldest || olderBusy.current || !hasOlder) return;
    const version = messagesRevision.current;
    olderBusy.current = true;
    setLoadingOlder(true);
    try {
      const response = await api.messages(conversationId, oldest.id);
      if (!mounted.current || version !== messagesRevision.current) return;
      setMessages((current) => mergeMessages([...current, ...response.messages]));
      setHasOlder(response.messages.length === 50);
    } catch (error) {
      if (mounted.current && version === messagesRevision.current) setMessageError(failureMessage(error));
    } finally {
      if (version === messagesRevision.current) { olderBusy.current = false; setLoadingOlder(false); }
    }
  }

  async function loadMoreCalls() {
    if (callsBusy.current || !hasMoreCalls) return;
    callsBusy.current = true;
    setLoadingCalls(true);
    try {
      const response = await api.callHistory(calls.length);
      if (mounted.current) {
        setCalls((current) => [...new Map([...current, ...response.calls].map((call) => [call.id, call])).values()]);
        setHasMoreCalls(response.calls.length === 50);
      }
    } catch (error) { if (mounted.current) setError(failureMessage(error)); }
    finally { callsBusy.current = false; if (mounted.current) setLoadingCalls(false); }
  }

  function addMessage(message: ChatMessage) {
    if (message.conversationId === selectedRef.current) setMessages((current) => mergeMessages([...current, message]));
    void refresh();
  }

  return { conversations, setConversations, following, calls, connected, loading, error, setError, refresh, refreshCalls,
    messages, messageError, setMessageError, loadingMessages, loadMessages, loadingOlder, hasOlder, loadOlder,
    loadingCalls, hasMoreCalls, loadMoreCalls, addMessage, applyReaction };
}
