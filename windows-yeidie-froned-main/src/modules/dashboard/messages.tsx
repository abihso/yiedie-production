import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@iconify/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MobileBottomNav } from "../../components/mobile-bottom-nav";
import { useCalls } from "../../features/calls/call-context";
import { conversationName, failureMessage, REACTIONS, useMobileInbox } from "../../features/messages/use-mobile-inbox";
import { useVoiceRecorder } from "../../features/messages/use-voice-recorder";
import { API_BASE_URL, api, normalizeMediaUrl, type ChatMessage, type Conversation, type User } from "../../lib/api";

const buttonStyle = "inline-flex min-h-10 min-w-10 items-center justify-center rounded-full p-2 text-[#010158] hover:bg-[#ECF0FA] disabled:opacity-40";
const primaryStyle = "rounded-xl bg-[#010158] px-4 py-3 text-sm font-semibold text-white disabled:opacity-40";
const fieldStyle = "w-full rounded-xl border border-slate-200 p-3 text-base outline-none focus:border-[#1900FF]";
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";
const dateLabel = (date: string) => new Date(date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
type Inbox = ReturnType<typeof useMobileInbox>;
type Filter = "All" | "Groups" | "Requests" | "Calls";

function IconButton({ label, icon, onClick, disabled = false }: { label: string; icon: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={buttonStyle}><Icon icon={icon} className="text-xl" /></button>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} onCancel={onClose} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-[#000057] shadow-xl backdrop:bg-slate-950/50" aria-label={title}>
    <header className="mb-4 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">{title}</h2><IconButton label="Close dialog" icon="mdi:close" onClick={onClose} /></header>
    {children}
  </dialog>;
}

function PersonAvatar({ name, url }: { name: string; url?: string | null }) {
  return <Avatar className="h-11 w-11 shrink-0"><AvatarImage src={normalizeMediaUrl(url)} alt={name} /><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>;
}

function Attachment({ message }: { message: ChatMessage }) {
  if (!message.attachmentUrl) return null;
  const url = `${API_BASE_URL}/conversations/${encodeURIComponent(message.conversationId)}/messages/${encodeURIComponent(message.id)}/attachment`;
  const inline = `${url}?inline=true`;
  return <div className="mt-2 min-w-0">
    {message.attachmentMime?.startsWith("image/") && <a href={inline} target="_blank" rel="noreferrer"><img src={inline} alt={message.attachmentName || "Shared image"} loading="lazy" className="max-h-64 max-w-full rounded-lg object-contain" /></a>}
    {message.attachmentMime?.startsWith("audio/") && <audio controls preload="metadata" src={inline} className="max-w-full" />}
    {message.attachmentMime?.startsWith("video/") && <video controls playsInline preload="metadata" src={inline} className="max-h-64 max-w-full rounded-lg" />}
    <a href={url} download className="mt-1 block break-all text-xs underline">{message.attachmentName || "Download attachment"}</a>
  </div>;
}

function Chat({ conversation, inbox, onBack, onCall, calling, onManage }: { conversation: Conversation; inbox: Inbox; onBack: () => void; onCall: (mode: "audio" | "video") => void; calling: boolean; onManage: () => void }) {
  const { user, connected, busy } = useCalls();
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [sending, setSending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reactingTo, setReactingTo] = useState<string | null>(null);
  const [reactionBusy, setReactionBusy] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const previousLast = useRef<string | undefined>(undefined);
  const sendingRef = useRef(false);
  const alive = useRef(true);
  const name = conversationName(conversation, user?.id);
  const pending = conversation.inboxState === "pending" || conversation.inboxState === "dismissed";
  const voice = useVoiceRecorder(conversation.id, setFile, inbox.setMessageError);
  const { recording, preparing } = voice;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const url = file ? URL.createObjectURL(file) : undefined;
    // Object URLs are browser resources; create and release them with the file lifecycle.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [file]);
  const lastId = inbox.messages.at(-1)?.id;
  useEffect(() => {
    if (lastId !== previousLast.current && nearBottom.current) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
    }
    previousLast.current = lastId;
  }, [lastId, inbox.loadingMessages]);

  async function send() {
    const body = draft.trim();
    if (sendingRef.current || recording || preparing || (!body && !file)) return;
    if (file && file.size > 25 * 1024 * 1024) { inbox.setMessageError("Choose a file smaller than 25 MB."); return; }
    sendingRef.current = true;
    setSending(true);
    inbox.setMessageError("");
    try {
      const response = await api.sendMessage(conversation.id, body, file ?? undefined);
      inbox.addMessage(response.message);
      if (alive.current) { setDraft(""); setFile(null); nearBottom.current = true; listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }
    } catch (error) { if (alive.current) inbox.setMessageError(failureMessage(error)); }
    finally { sendingRef.current = false; if (alive.current) setSending(false); }
  }

  async function react(message: ChatMessage, emoji: string) {
    if (reactionBusy) return;
    setReactionBusy(true);
    try {
      const result = await api.reactToMessage(conversation.id, message.id, emoji);
      inbox.applyReaction({ ...result, conversationId: conversation.id, messageId: message.id });
      if (alive.current) setReactingTo(null);
    } catch (error) { if (alive.current) inbox.setMessageError(failureMessage(error)); }
    finally { if (alive.current) setReactionBusy(false); }
  }

  async function decide(state: "accepted" | "dismissed") {
    setRequestBusy(true);
    try {
      await api.updateInbox(conversation.id, state);
      await inbox.refresh();
      if (alive.current && state === "dismissed") onBack();
    } catch (error) { if (alive.current) inbox.setMessageError(failureMessage(error)); }
    finally { if (alive.current) setRequestBusy(false); }
  }

  async function older() {
    const list = listRef.current;
    const height = list?.scrollHeight ?? 0;
    const top = list?.scrollTop ?? 0;
    await inbox.loadOlder();
    requestAnimationFrame(() => { if (list && alive.current) list.scrollTop = top + list.scrollHeight - height; });
  }

  return <section className="flex h-dvh min-h-0 flex-col bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
    <header className="flex shrink-0 items-center justify-between gap-1 border-b border-[#ACA9FF] pb-2">
      <div className="flex min-w-0 items-center gap-1">
        <IconButton label="Back to conversations" icon="mdi:arrow-left" onClick={onBack} />
        <PersonAvatar name={name} url={conversation.kind === "direct" ? conversation.members.find((member) => member.id !== user?.id)?.avatarUrl : undefined} />
        <div className="min-w-0"><h1 className="truncate text-sm font-semibold text-[#000057]">{name}</h1><p className="text-xs text-slate-500">{conversation.kind === "group" ? `${conversation.members.length} members` : connected ? "Direct message" : "Reconnecting…"}</p></div>
      </div>
      <div className="flex shrink-0">
        <IconButton label="Start audio call" icon="famicons:call-outline" onClick={() => onCall("audio")} disabled={!connected || busy || calling || recording || preparing || pending} />
        <IconButton label="Start video call" icon="hugeicons:video-01" onClick={() => onCall("video")} disabled={!connected || busy || calling || recording || preparing || pending} />
        {conversation.kind === "group" && <IconButton label="Manage group" icon="mdi:dots-vertical" onClick={onManage} />}
      </div>
    </header>
    {!connected && <p role="status" className="bg-amber-50 p-2 text-xs text-amber-800">Reconnecting to live updates. Messages can still be sent.</p>}
    {pending && <div className="shrink-0 rounded-xl bg-indigo-50 p-3 text-sm"><p>{name} wants to message you. Accept to reply or call.</p><div className="mt-2 flex gap-2"><button className={primaryStyle} disabled={requestBusy} onClick={() => void decide("accepted")}>Accept</button><button className={buttonStyle} disabled={requestBusy} onClick={() => void decide("dismissed")}>Dismiss</button></div></div>}
    <div ref={listRef} onScroll={() => { const list = listRef.current; if (list) nearBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 100; }} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain py-4" aria-label="Messages">
      {inbox.hasOlder && <button type="button" onClick={() => void older()} disabled={inbox.loadingOlder} className="self-center rounded-full bg-slate-100 px-4 py-2 text-xs text-[#010158]">{inbox.loadingOlder ? "Loading…" : "Load older messages"}</button>}
      {inbox.loadingMessages && !inbox.messages.length ? <div role="status" aria-label="Loading messages" className="flex flex-col gap-4 py-4">{[0, 1, 2, 3].map((item) => <div key={item} className={`flex w-full ${item % 2 ? "justify-end" : "justify-start"}`}><Skeleton className={`h-14 ${item % 2 ? "w-3/5" : "w-4/5"} rounded-2xl`} /></div>)}</div> : !inbox.messages.length && !inbox.messageError ? <p className="py-8 text-center text-sm text-slate-500">No messages yet. Say hello.</p> : inbox.messages.map((message) => {
        const outgoing = message.senderId === user?.id;
        const sender = conversation.members.find((member) => member.id === message.senderId);
        const reactions = REACTIONS.map((emoji) => ({ emoji, users: (message.reactions ?? []).filter((reaction) => reaction.emoji === emoji).map((reaction) => reaction.userId) })).filter((reaction) => reaction.users.length);
        return <article key={message.id} className={`min-w-0 max-w-[88%] ${outgoing ? "self-end" : "self-start"}`}>
          {conversation.kind === "group" && !outgoing && <p className="mb-1 text-xs font-medium text-slate-600">{sender?.fullName || "Former member"}</p>}
          <div className={`min-w-0 rounded-2xl px-3 py-2 text-sm ${outgoing ? "rounded-br-sm bg-[#010158] text-white" : "rounded-bl-sm bg-[#ECF0FA] text-[#20203f]"}`}>
            {message.body && <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{message.body}</p>}
            <Attachment message={message} />
            <time dateTime={message.createdAt} className="mt-1 block text-right text-[10px] opacity-70">{dateLabel(message.createdAt)}</time>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {reactions.map(({ emoji, users }) => <button key={emoji} type="button" disabled={reactionBusy || pending} onClick={() => void react(message, emoji)} aria-label={`${emoji}, ${users.length} reactions`} aria-pressed={users.includes(user?.id ?? "")} className={`rounded-full border px-2 py-1 text-xs ${users.includes(user?.id ?? "") ? "border-indigo-400 bg-indigo-50" : "border-slate-200"}`}>{emoji} {users.length}</button>)}
            {!pending && <button type="button" onClick={() => setReactingTo(reactingTo === message.id ? null : message.id)} aria-label="React to message" aria-expanded={reactingTo === message.id} className="rounded-full p-2 text-slate-500"><Icon icon="mdi:emoticon-outline" /></button>}
          </div>
          {reactingTo === message.id && <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">{REACTIONS.map((emoji) => <button key={emoji} type="button" aria-label={`React ${emoji}`} disabled={reactionBusy} onClick={() => void react(message, emoji)} className="p-2 text-lg">{emoji}</button>)}</div>}
        </article>;
      })}
    </div>
    {inbox.messageError && <div role="alert" className="mb-2 flex shrink-0 items-center justify-between gap-2 text-xs text-red-600"><span>{inbox.messageError}</span>{!inbox.messages.length && <button className="underline" onClick={() => void inbox.loadMessages()}>Retry loading</button>}</div>}
    {!pending && <div className="shrink-0">
      {file && <div className="mb-2 rounded-xl bg-[#ECF0FA] p-2"><div className="flex items-center justify-between gap-2"><span className="truncate text-xs">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span><IconButton label="Remove attachment" icon="mdi:close" disabled={sending} onClick={() => setFile(null)} /></div>{preview && file.type.startsWith("audio/") && <audio controls src={preview} className="h-10 w-full" />}{preview && file.type.startsWith("image/") && <img src={preview} alt="Attachment preview" className="max-h-24 rounded-lg" />}</div>}
      {(recording || preparing) && <div role="status" className="mb-2 flex items-center justify-between rounded-xl bg-red-50 px-3 text-sm text-red-700"><span>{preparing ? "Waiting for microphone…" : `Recording ${Math.floor(voice.seconds / 60)}:${String(voice.seconds % 60).padStart(2, "0")}`}</span><div className="flex"><IconButton label="Cancel recording" icon="mdi:close" onClick={voice.cancel} />{recording && <IconButton label="Stop recording and review" icon="mdi:stop" onClick={voice.stop} />}</div></div>}
      {emojiOpen && <div className="mb-2 flex flex-wrap gap-1 rounded-xl border bg-white p-2">{REACTIONS.map((emoji) => <button key={emoji} type="button" aria-label={`Insert ${emoji}`} onClick={() => { setDraft((current) => `${current}${emoji}`.slice(0, 4000)); setEmojiOpen(false); }} className="p-2 text-xl">{emoji}</button>)}</div>}
      <form onSubmit={(event) => { event.preventDefault(); void send(); }} className="flex items-end gap-0.5 rounded-3xl bg-[#ECF0FA] px-1 py-2">
        <input ref={fileRef} type="file" className="hidden" onChange={(event) => { const next = event.target.files?.[0]; if (next && next.size <= 25 * 1024 * 1024) { setFile(next); inbox.setMessageError(""); } else if (next) inbox.setMessageError("Choose a file smaller than 25 MB."); event.target.value = ""; }} />
        <IconButton label="Attach a file" icon="mdi:paperclip" onClick={() => fileRef.current?.click()} disabled={sending || recording || preparing} />
        <IconButton label="Choose an emoji" icon="mdi:emoticon-outline" onClick={() => setEmojiOpen(!emojiOpen)} disabled={sending || recording || preparing} />
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} rows={1} disabled={sending || recording || preparing} placeholder="Message…" aria-label="Write a message" className="my-1 max-h-28 min-h-8 min-w-0 flex-1 resize-none bg-transparent py-1 text-base outline-none" />
        <IconButton label="Record voice message" icon="mdi:microphone" onClick={() => void voice.start()} disabled={sending || recording || preparing || !!file} />
        <button type="submit" disabled={sending || recording || preparing || (!draft.trim() && !file)} aria-label={sending ? "Sending message" : "Send message"} className="m-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#010158] text-white disabled:opacity-40"><Icon icon={sending ? "svg-spinners:180-ring" : "mdi:send"} /></button>
      </form>
    </div>}
  </section>;
}

function GroupSettings({ conversation, following, userId, onClose, refresh, onRemoved }: { conversation: Conversation; following: User[]; userId: string; onClose: () => void; refresh: () => Promise<void>; onRemoved: () => void }) {
  const [title, setTitle] = useState(conversation.title || "");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const owner = conversation.createdBy === userId;
  async function act(work: () => Promise<unknown>, remove = false) {
    if (working) return;
    setWorking(true); setError("");
    try { await work(); await refresh(); if (remove) onRemoved(); }
    catch (error) { setError(failureMessage(error)); }
    finally { setWorking(false); }
  }
  return <Modal title="Group settings" onClose={onClose}>
    {owner && <form onSubmit={(event) => { event.preventDefault(); void act(() => api.renameGroup(conversation.id, title.trim())); }} className="flex gap-2"><input aria-label="Group name" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className={fieldStyle} /><button disabled={working || !title.trim()} className={primaryStyle}>Save</button></form>}
    <h3 className="mt-4 font-semibold">Members</h3><div className="mt-2 space-y-2">{conversation.members.map((member) => <div key={member.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"><span>{member.fullName}{member.id === conversation.createdBy ? " · Owner" : ""}</span>{owner && member.id !== userId && <button disabled={working} className="text-red-600" onClick={() => void act(() => api.removeGroupMember(conversation.id, member.id))}>Remove</button>}</div>)}</div>
    {owner && <><h3 className="mt-4 font-semibold">Add members</h3><div className="mt-2 space-y-2">{following.filter((person) => !conversation.members.some((member) => member.id === person.id)).map((person) => <div key={person.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"><span>{person.fullName}</span><button disabled={working} onClick={() => void act(() => api.addGroupMember(conversation.id, person.id))}>Add</button></div>)}</div></>}
    {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
    {confirmDelete ? <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"><p>{owner ? "Delete this group and its messages for everyone?" : "Leave this group? You will lose access to its messages."}</p><div className="mt-2 flex gap-3"><button disabled={working} onClick={() => void act(() => owner ? api.deleteGroup(conversation.id) : api.removeGroupMember(conversation.id, userId), true)} className="font-semibold">{working ? "Working…" : owner ? "Delete group" : "Leave group"}</button><button disabled={working} onClick={() => setConfirmDelete(false)}>Cancel</button></div></div> : <button disabled={working} onClick={() => setConfirmDelete(true)} className="mt-5 w-full rounded-xl border border-red-200 p-3 text-sm text-red-600">{owner ? "Delete group" : "Leave group"}</button>}
  </Modal>;
}

function MobileInbox() {
  const { user, connected, busy, startCall } = useCalls();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const conversationId = params.get("conversation");
  const inbox = useMobileInbox(conversationId);
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");
  const [picker, setPicker] = useState<"message" | "audio" | "video" | null>(null);
  const [peopleSearch, setPeopleSearch] = useState("");
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [manageOpen, setManageOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [calling, setCalling] = useState(false);
  const callingRef = useRef(false);
  const conversation = inbox.conversations.find((item) => item.id === conversationId);
  function open(id: string) { setParams((current) => { const next = new URLSearchParams(current); next.set("conversation", id); return next; }); }
  function back() { setManageOpen(false); setParams((current) => { const next = new URLSearchParams(current); next.delete("conversation"); return next; }, { replace: true }); }

  async function call(target: Conversation, mode: "audio" | "video") {
    if (callingRef.current || busy || !connected) return;
    callingRef.current = true; setCalling(true); inbox.setMessageError(""); inbox.setError("");
    try {
      if (target.kind === "group") {
        const result = await api.createCall({ conversationId: target.id, mode });
        navigate(`/callroom/groups-call?callId=${encodeURIComponent(result.call.id)}`);
      } else {
        const member = target.members.find((person) => person.id !== user?.id);
        if (!member) throw new Error("This conversation has no other member.");
        await startCall({ conversationId: target.id, targetUserId: member.id, type: mode });
      }
    } catch (error) { inbox.setMessageError(failureMessage(error)); inbox.setError(failureMessage(error)); }
    finally { callingRef.current = false; setCalling(false); }
  }

  async function choose(person: User) {
    if (working) return;
    setWorking(true); setDialogError("");
    try {
      const response = await api.directConversation(person.id);
      const target = response.conversation;
      inbox.setConversations((current) => [target, ...current.filter((item) => item.id !== target.id)]);
      open(target.id);
      setPicker(null);
      if (picker === "audio" || picker === "video") await call(target, picker);
    } catch (error) { setDialogError(failureMessage(error)); }
    finally { setWorking(false); }
  }

  async function createGroup() {
    if (working) return;
    setWorking(true); setDialogError("");
    try {
      const response = await api.createGroup(groupTitle.trim(), memberIds);
      inbox.setConversations((current) => [response.conversation, ...current.filter((item) => item.id !== response.conversation.id)]);
      open(response.conversation.id); setGroupOpen(false); setGroupTitle(""); setMemberIds([]);
    } catch (error) { setDialogError(failureMessage(error)); }
    finally { setWorking(false); }
  }

  const query = search.trim().toLocaleLowerCase();
  const visible = inbox.conversations.filter((item) => {
    if (filter === "Requests" ? item.inboxState !== "pending" : item.inboxState === "pending" || item.inboxState === "dismissed") return false;
    if (filter === "Groups" && item.kind !== "group") return false;
    return `${conversationName(item, user?.id)} ${item.latestMessage?.body ?? ""} ${item.latestMessage?.attachmentName ?? ""}`.toLocaleLowerCase().includes(query);
  });
  const visibleCalls = inbox.calls.filter((item) => {
    const target = inbox.conversations.find((conversation) => conversation.id === item.conversationId);
    return target && conversationName(target, user?.id).toLocaleLowerCase().includes(query);
  });
  const requestCount = inbox.conversations.filter((item) => item.inboxState === "pending").length;

  return <div className="bg-white text-[#000057]">
    {conversation ? <Chat key={conversation.id} conversation={conversation} inbox={inbox} onBack={back} onCall={(mode) => void call(conversation, mode)} calling={calling} onManage={() => setManageOpen(true)} /> : <main className="min-h-dvh px-5 py-4 pb-24">
      <header className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><PersonAvatar name={user?.fullName || "Messages"} url={user?.avatarUrl} /><div className="min-w-0"><h1 className="text-lg font-semibold">Messages</h1><p className="truncate text-xs text-slate-500">{user?.fullName || "Your inbox"}</p></div></div><div className="flex">
        <IconButton label="New audio call" icon="famicons:call-outline" disabled={!connected || busy || calling} onClick={() => { setPicker("audio"); setPeopleSearch(""); setDialogError(""); }} />
        <IconButton label="New video call" icon="hugeicons:video-01" disabled={!connected || busy || calling} onClick={() => { setPicker("video"); setPeopleSearch(""); setDialogError(""); }} />
        <IconButton label="New message" icon="mdi:square-edit-outline" onClick={() => { setPicker("message"); setPeopleSearch(""); setDialogError(""); }} />
      </div></header>
      {conversationId && !inbox.loading && <p role="alert" className="mt-3 text-sm text-red-600">This conversation is no longer available. <button onClick={back} className="underline">Return to inbox</button></p>}
      <label className="relative mt-4 flex items-center"><Icon icon="mdi:magnify" className="absolute left-4 text-xl text-slate-500" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={filter === "Calls" ? "Search calls" : "Search messages"} aria-label="Search conversations" className="h-12 w-full rounded-full bg-[#ECF0FA] pl-12 pr-4 text-base outline-none focus:ring-2 focus:ring-indigo-300" /></label>
      <div className="mt-4 flex items-center gap-3 overflow-x-auto pb-1">{inbox.following.slice(0, 8).map((person) => <button key={person.id} type="button" disabled={working} aria-label={`Message ${person.fullName}`} onClick={() => { setPicker("message"); setDialogError(""); void choose(person); }} className="flex w-14 shrink-0 flex-col items-center gap-1"><PersonAvatar name={person.fullName} url={person.avatarUrl} /><span className="w-full truncate text-[10px]">{person.fullName}</span></button>)}<button type="button" aria-label="Create a group" onClick={() => { setGroupOpen(true); setDialogError(""); }} className="flex shrink-0 flex-col items-center gap-1"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ECF0FA]"><Icon icon="mdi:account-multiple-plus-outline" className="text-2xl" /></span><span className="text-[10px]">New group</span></button></div>
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1" aria-label="Message filters">{(["All", "Groups", "Requests", "Calls"] as Filter[]).map((item) => <button key={item} type="button" onClick={() => { setFilter(item); if (item === "Calls") void inbox.refreshCalls(); }} aria-pressed={filter === item} className={`shrink-0 rounded-2xl border px-4 py-2 text-xs ${filter === item ? "border-[#1900FF] bg-indigo-50 font-semibold text-[#1900FF]" : "border-[#ACA9FF]"}`}>{item}{item === "Requests" && requestCount > 0 ? ` (${requestCount})` : ""}</button>)}</div>
      {inbox.error && <p role="alert" className="mt-3 text-sm text-red-600">{inbox.error} <button onClick={() => { void inbox.refresh(); void inbox.refreshCalls(); }} className="underline">Retry</button></p>}
      <section className="mt-3" aria-label={filter === "Calls" ? "Call history" : "Conversations"}>
        {inbox.loading ? <div role="status" aria-label="Loading conversations" className="space-y-1 py-2">{[0, 1, 2, 3, 4].map((item) => <div key={item} className="flex items-center gap-3 border-b border-slate-100 py-4"><Skeleton className="h-11 w-11 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-40 max-w-full" /><Skeleton className="h-2.5 w-3/4" /></div><Skeleton className="h-3 w-10" /></div>)}</div> : filter === "Calls" ? <>
          <p className="mb-3 text-xs text-slate-500">Started and connected calls</p>
          {visibleCalls.map((item) => {
            const target = inbox.conversations.find((conversation) => conversation.id === item.conversationId)!;
            const name = conversationName(target, user?.id);
            return <div key={item.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-3"><button type="button" onClick={() => open(target.id)} className="min-w-0 text-left"><span className="block truncate text-sm font-semibold">{name}</span><span className="mt-1 block text-xs text-slate-500">{item.createdBy === user?.id ? "Outgoing" : "Incoming"} {item.mode} · {item.endedAt ? "Ended" : "Started"}</span><time className="text-xs text-slate-500" dateTime={item.createdAt}>{dateLabel(item.createdAt)}</time></button><IconButton label={`${!item.endedAt && target.kind === "group" ? "Join" : "Call"} ${name}`} icon={item.mode === "video" ? "hugeicons:video-01" : "famicons:call-outline"} disabled={busy || !connected || calling} onClick={() => void call(target, item.mode)} /></div>;
          })}
          {!visibleCalls.length && !inbox.loadingCalls && <p className="py-8 text-center text-sm text-slate-500">{search ? "No calls match your search." : "No calls yet. Use the call buttons above to get started."}</p>}
          {inbox.loadingCalls && <div role="status" aria-label="Loading calls" className="space-y-1 py-2">{[0, 1, 2].map((item) => <div key={item} className="flex items-center justify-between border-b border-slate-100 py-3"><div className="space-y-2"><Skeleton className="h-3 w-36" /><Skeleton className="h-2.5 w-48 max-w-full" /></div><Skeleton className="h-9 w-9 rounded-full" /></div>)}</div>}
          {inbox.hasMoreCalls && <button className={buttonStyle} disabled={inbox.loadingCalls} onClick={() => void inbox.loadMoreCalls()}>Load older calls</button>}
        </> : !visible.length ? <p className="py-8 text-center text-sm text-slate-500">{search ? "No conversations match your search." : filter === "Requests" ? "No pending message requests." : filter === "Groups" ? "Create a group to start chatting together." : "No conversations yet. Choose someone above to say hello."}</p> : visible.map((item) => {
          const name = conversationName(item, user?.id);
          return <button key={item.id} type="button" onClick={() => open(item.id)} className="flex w-full items-center justify-between gap-2 border-b border-slate-100 py-4 text-left"><span className="flex min-w-0 items-center gap-3"><PersonAvatar name={name} url={item.kind === "direct" ? item.members.find((member) => member.id !== user?.id)?.avatarUrl : undefined} /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{name}</span><span className="mt-1 block truncate text-xs text-slate-500">{item.latestMessage?.body || item.latestMessage?.attachmentName || "Start a conversation"}</span></span></span><span className="flex shrink-0 flex-col items-end gap-1"><span className="text-[10px] text-slate-500">{new Date(item.latestMessage?.createdAt || item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>{!!item.unreadCount && <span aria-label={`${item.unreadCount} unread messages`} className="rounded-full bg-[#010158] px-2 py-0.5 text-xs text-white">{item.unreadCount}</span>}</span></button>;
        })}
      </section>
      <MobileBottomNav />
    </main>}
    {picker && <Modal title={picker === "message" ? "New message" : `New ${picker} call`} onClose={() => setPicker(null)}>
      <input type="search" aria-label="Find a person" placeholder="Find a person you follow" value={peopleSearch} onChange={(event) => setPeopleSearch(event.target.value)} className={fieldStyle} />
      <div className="mt-3 space-y-1">{inbox.following.filter((person) => person.fullName.toLocaleLowerCase().includes(peopleSearch.toLocaleLowerCase())).map((person) => <button key={person.id} type="button" disabled={working} onClick={() => void choose(person)} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-indigo-50"><PersonAvatar name={person.fullName} url={person.avatarUrl} /><span>{person.fullName}</span></button>)}</div>
      {!inbox.following.length && <p className="mt-4 text-sm text-slate-500">Follow people from Discover to start a conversation. <button className="underline" onClick={() => navigate("/dashboard/discovery")}>Find people</button></p>}
      {!!inbox.following.length && !inbox.following.some((person) => person.fullName.toLocaleLowerCase().includes(peopleSearch.toLocaleLowerCase())) && <p className="p-3 text-sm text-slate-500">No people match your search.</p>}
      {working && <p role="status" className="mt-3 text-sm">Opening conversation…</p>}{dialogError && <p role="alert" className="mt-3 text-sm text-red-600">{dialogError}</p>}
    </Modal>}
    {groupOpen && <Modal title="Create a group" onClose={() => setGroupOpen(false)}><form onSubmit={(event) => { event.preventDefault(); void createGroup(); }}><input value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} maxLength={120} placeholder="Group name" aria-label="Group name" required className={fieldStyle} /><p className="my-3 text-xs text-slate-500">Choose 2–5 people you follow.</p><div className="space-y-2">{inbox.following.map((person) => <label key={person.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm"><input type="checkbox" checked={memberIds.includes(person.id)} disabled={working || (memberIds.length === 5 && !memberIds.includes(person.id))} onChange={(event) => setMemberIds((current) => event.target.checked ? [...current, person.id] : current.filter((id) => id !== person.id))} /><span>{person.fullName}</span></label>)}</div>{inbox.following.length < 2 && <p className="my-3 text-sm text-slate-500">Follow at least two people to create a group.</p>}{dialogError && <p role="alert" className="mt-3 text-sm text-red-600">{dialogError}</p>}<button disabled={working || !groupTitle.trim() || memberIds.length < 2} className={`${primaryStyle} mt-4 w-full`}>{working ? "Creating…" : "Create group"}</button></form></Modal>}
    {manageOpen && conversation && user && <GroupSettings conversation={conversation} following={inbox.following} userId={user.id} onClose={() => setManageOpen(false)} refresh={inbox.refresh} onRemoved={back} />}
  </div>;
}

export default function MessagesMobile() {
  const { user } = useCalls();
  return <MobileInbox key={user?.id || "signed-out"} />;
}
