import { useCallback, useEffect, useRef, useState } from "react";

const CONSTRAINTS: MediaStreamConstraints = { video: { facingMode: "user" } };

export default function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (streamRef.current)
      streamRef.current.getTracks().forEach((t) => t.stop());

    const stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
    video.srcObject = stream;
    streamRef.current = stream;

    try {
      await video.play();
      setReady(true);
    } catch (err) {
      const domErr = err as DOMException;
      if (domErr?.name !== "AbortError") throw err;
      // play() dibatalkan (biasanya karena pause saat cleanup); biarkan saja.
    }
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setReady(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  return { videoRef, ready, start, stop };
}
