"use client";
import React, { useEffect, useRef, useState } from "react";
import useCamera from "@/hooks/useCamera";
import useFaceLoop from "@/hooks/useFaceLoop";
import { loadFaceApi, MIN_FACE_SIZE } from "@/utils/face";
import type { CapturedDescriptor } from "@/types/descriptor";

type Props = {
  onCaptured: (payload: CapturedDescriptor) => void;
  className?: string;
};

export default function FaceCapture({ onCaptured, className }: Props) {
  const { videoRef, start, stop } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { startLoop, stopLoop } = useFaceLoop();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [faceapi, setFaceapi] = useState<any>(null);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    (async () => {
      setStatus("loading models...");
      const f = await loadFaceApi();
      setFaceapi(f);
      setStatus("starting camera...");
      await start();
      setStatus("ready");
      startLoop({
        faceapi: f,
        video: videoRef.current,
        canvas: canvasRef.current,
        onDetect: async ({ detection, displaySize }) => {
          const c = canvasRef.current;
          const ctx = c?.getContext("2d");
          if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
          if (!detection) {
            setStatus("no face");
            return;
          }
          const { detection: det } = detection;
          const score = det.score ?? 0;
          const { width, height } = det.box;
          if (
            score >= 0.5 &&
            width >= MIN_FACE_SIZE &&
            height >= MIN_FACE_SIZE
          ) {
            const resized = f.resizeResults(detection, displaySize);
            if (c) {
              f.draw.drawDetections(c, resized);
              f.draw.drawFaceLandmarks(c, resized);
            }
            setStatus("face ok — click capture");
          } else {
            setStatus("face low quality");
          }
        },
        fps: 10,
      });
    })();
    return () => {
      stopLoop();
      stop();
    };
  }, [start, stop, startLoop, stopLoop, videoRef]);

  const handleCapture = async () => {
    if (!faceapi || !videoRef.current) return;
    const video = videoRef.current;
    const res = await faceapi
      .detectSingleFace(video)
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!res) {
      setStatus("no face to capture");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || video.clientWidth || 480;
    canvas.height = video.videoHeight || video.clientHeight || 360;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    const imageBase64 = canvas.toDataURL("image/jpeg", 0.92);
    onCaptured({
      descriptor: Array.from(res.descriptor),
      imageBase64,
      fileName: `capture-${Date.now()}.jpg`,
    });
    setStatus("captured!");
  };

  return (
    <div className={className}>
      <div className="relative w-full max-w-md">
        <video
          ref={videoRef}
          className="block h-[360px] w-[480px] max-w-full rounded bg-black"
          autoPlay
          muted
          playsInline
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-[360px] w-[480px] max-w-full"
        />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button
          onClick={handleCapture}
          className="rounded bg-sky-600 px-3 py-2 text-white"
        >
          Capture
        </button>
        <span className="text-sm text-slate-600">Status: {status}</span>
      </div>
    </div>
  );
}
