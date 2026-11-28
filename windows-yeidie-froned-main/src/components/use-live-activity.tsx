import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useCalls } from "../features/calls/call-context";

type LiveCounts = {
  messages: number;
  feed: number;
  appointments: number;
};

type BookingActivity = {
  clientId: string;
  counsellorId: string;
};

type FeedActivity = {
  actorId: string;
};

type MessageActivity = {
  senderId: string;
};

type ConversationActivity = {
  createdBy?: string;
};

const initialCounts: LiveCounts = {
  messages: 0,
  feed: 0,
  appointments: 0,
};

export function useLiveActivity() {
  const { socket, user } = useCalls();
  const { pathname } = useLocation();
  const [activity, setActivity] = useState(() => ({
    pathname,
    userId: user?.id,
    counts: initialCounts,
  }));
  const counts =
    activity.pathname === pathname && activity.userId === user?.id
      ? activity.counts
      : initialCounts;

  useEffect(() => {
    if (!socket || !user) return;

    const increment = (key: keyof LiveCounts) => {
      setActivity((current) => {
        const currentCounts =
          current.pathname === pathname && current.userId === user.id
            ? current.counts
            : initialCounts;
        return {
          pathname,
          userId: user.id,
          counts: {
            ...currentCounts,
            [key]: Math.min(currentCounts[key] + 1, 99),
          },
        };
      });
    };
    const onMessage = (message: MessageActivity) => {
      if (message.senderId !== user.id && pathname !== "/dashboard/messages") {
        increment("messages");
      }
    };
    const onConversation = (conversation: ConversationActivity) => {
      if (
        conversation.createdBy !== user.id &&
        pathname !== "/dashboard/messages"
      ) {
        increment("messages");
      }
    };
    const onFeed = (activity: FeedActivity) => {
      if (activity.actorId !== user.id && pathname !== "/dashboard/feeds") {
        increment("feed");
      }
    };
    const onBooking = (booking: BookingActivity) => {
      const isForUser =
        user.role === "admin" ||
        booking.clientId === user.id ||
        booking.counsellorId === user.id;
      if (isForUser && pathname !== "/home") increment("appointments");
    };

    socket.on("message:new", onMessage);
    socket.on("conversation:new", onConversation);
    socket.on("feed:updated", onFeed);
    socket.on("booking:created", onBooking);
    socket.on("booking:updated", onBooking);

    return () => {
      socket.off("message:new", onMessage);
      socket.off("conversation:new", onConversation);
      socket.off("feed:updated", onFeed);
      socket.off("booking:created", onBooking);
      socket.off("booking:updated", onBooking);
    };
  }, [pathname, socket, user]);

  return counts;
}
