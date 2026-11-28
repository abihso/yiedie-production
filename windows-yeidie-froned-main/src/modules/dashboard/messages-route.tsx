import { useEffect, useState } from "react";
import MessagesMobile from "./messages.tsx";
import Messages from "./tabs/messages.tsx";

const MessagesRoute = () => {
  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia("(max-width: 767px)").matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const updateViewport = () => setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  return isMobile ? <MessagesMobile /> : <Messages />;
};

export default MessagesRoute;
