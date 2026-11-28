import { useEffect, useRef, useState } from "react";
import { failureMessage } from "./use-mobile-inbox";

// Record locally; stopping creates a draft so the user can review before sending.
export function useVoiceRecorder(conversationId: string | null, onFile: (file: File) => void, onError: (error: string) => void) {
  const [recording, setRecording] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const epoch = useRef(0);
  const requesting = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  function cancel() {
    epoch.current++;
    requesting.current = false;
    if (recorder.current) {
      recorder.current.onstop = null;
      if (recorder.current.state !== "inactive") recorder.current.stop();
    }
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
    clearInterval(timer.current);
    setRecording(false);
    setPreparing(false);
    setSeconds(0);
  }

  useEffect(() => {
    const recordingEpoch = epoch;
    return () => {
      recordingEpoch.current++;
      if (recorder.current) {
        recorder.current.onstop = null;
        if (recorder.current.state !== "inactive") recorder.current.stop();
      }
      stream.current?.getTracks().forEach((track) => track.stop());
      clearInterval(timer.current);
    };
  }, [conversationId]);

  async function start() {
    if (!conversationId || requesting.current || recorder.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      onError("Voice recording is unavailable in this browser. You can attach an audio file instead.");
      return;
    }
    requesting.current = true;
    setPreparing(true);
    const version = epoch.current;
    let captured: MediaStream | null = null;
    try {
      captured = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (version !== epoch.current) { captured.getTracks().forEach((track) => track.stop()); return; }
      stream.current = captured;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type));
      const active = new MediaRecorder(captured, mimeType ? { mimeType } : undefined);
      recorder.current = active;
      const chunks: Blob[] = [];
      let size = 0;
      active.ondataavailable = ({ data }) => {
        if (data.size) { chunks.push(data); size += data.size; }
        if (size >= 24 * 1024 * 1024 && active.state !== "inactive") active.stop();
      };
      active.onerror = () => { cancel(); onError("Recording failed. Please try again."); };
      active.onstop = () => {
        captured?.getTracks().forEach((track) => track.stop());
        clearInterval(timer.current);
        stream.current = null;
        recorder.current = null;
        if (version !== epoch.current) return;
        setRecording(false);
        const type = active.mimeType || chunks[0]?.type || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (!blob.size) { onError("No audio was recorded. Please try again."); return; }
        const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        onFile(new File([blob], `voice-message-${Date.now()}.${extension}`, { type }));
      };
      active.start(1000);
      setSeconds(0);
      setRecording(true);
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 300 && active.state !== "inactive") active.stop();
      }, 1000);
    } catch (error) {
      captured?.getTracks().forEach((track) => track.stop());
      if (version === epoch.current) { cancel(); onError(failureMessage(error)); }
    } finally {
      if (version === epoch.current) { requesting.current = false; setPreparing(false); }
    }
  }

  return { recording, preparing, seconds, start, cancel, stop: () => { if (recorder.current?.state === "recording") recorder.current.stop(); } };
}
