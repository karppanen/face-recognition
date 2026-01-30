"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  loadFaceApi,
  normalizePayload,
  buildMatcherMany,
  LOOP_FPS,
  MIN_FACE_SIZE,
} from "@/utils/face";
import useCamera from "@/hooks/useCamera";
import useFaceLoop from "@/hooks/useFaceLoop";
import { playSound } from "../utils/playSound";
import model from "../config/model";
import { enqueueSnackbar } from "notistack";

// OPTIONAL: tipe rapi
type FaceLabel = { id: number; label: string; descriptors: number[][] };

export default function FaceAttendance() {
  const { videoRef, start, stop } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { startLoop, stopLoop } = useFaceLoop();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const faceapiRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matcherRef = useRef<any>(null);

  // simpan labels normalisasi + peta label->id
  const labelsRef = useRef<FaceLabel[]>([]);
  const labelToIdRef = useRef<Map<string, number>>(new Map());

  // cooldown sebaiknya per userId (string)
  const cooldown = useRef<Map<string, number>>(new Map());

  const [status, setStatus] = useState("idle");
  const updateStatus = useCallback(
    (next: string) =>
      setStatus((prev) => {
        if (prev === next) return prev;
        return next;
      }),
    [],
  );
  const [lastMatch, setLastMatch] = useState<{
    userId: number | null;
    label: string;
    distance: number;
    ts: string;
  } | null>(null);

  // post attendance sekarang kirim userId + info lain
  const postAttendance = useCallback(
    async (userId: number, label: string, distance: number) => {
      const key = String(userId);
      const now = Date.now();
      if ((cooldown.current.get(key) ?? 0) + 10_000 > now) return;
      cooldown.current.set(key, now);

      try {
        const res = await fetch("/api/absensi", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            label,
            distance,
            detectedAt: new Date().toISOString(),
          }),
        });

        if (res.ok) {
          playSound(model.SOUND_ATTENDANCE_SUCCESS);
          enqueueSnackbar(`Berhasil Absensi-${label}`, { variant: "success" });
        } else {
          const data = await res.json().catch(() => ({}));
          const msg =
            data.message || data.error || res.statusText || "Unknown error";
          playSound(model.SOUND_ATTENDANCE_FAIL);
          enqueueSnackbar(`Gagal Absensi: ${msg}`, {
            variant: "error",
          });
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        playSound(model.SOUND_ATTENDANCE_FAIL);
        enqueueSnackbar(`Network error: ${err.message}`, { variant: "error" });
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    let startPromise: Promise<void> | null = null;

    (async () => {
      updateStatus("loading models...");
      const f = await loadFaceApi();
      if (cancelled) return;
      faceapiRef.current = f;

      updateStatus("starting camera...");
      startPromise = start();
      try {
        await startPromise;
      } catch (err) {
        if (!cancelled) {
          updateStatus("camera start failed");
          enqueueSnackbar("Tidak bisa membuka kamera", { variant: "error" });
          console.error(err);
        }
        return;
      }
      if (cancelled) {
        stop();
        return;
      }

      // Ambil descriptors dari backend (gunakan view kamu)
      updateStatus("loading descriptors...");
      let normalized: FaceLabel[] = [];
      try {
        const res = await fetch("/api/face-descriptors");
        if (!res.ok) throw new Error(res.statusText);
        const raw = await res.json();
        normalized = normalizePayload(raw);
      } catch (err) {
        updateStatus("failed to load descriptors");
        console.error(err);
        stop();
        return;
      }
      if (cancelled) return;

      labelsRef.current = normalized;
      labelToIdRef.current = new Map(normalized.map((x) => [x.label, x.id]));

      if (!normalized.length) {
        updateStatus("ready (no descriptors)");
      } else {
        matcherRef.current = buildMatcherMany(f, normalized);
        updateStatus("ready");
      }

      if (cancelled) return;
      startLoop({
        faceapi: f,
        video: videoRef.current,
        canvas: canvasRef.current,
        fps: LOOP_FPS,
        onDetect: async ({ detection, displaySize }) => {
          const c = canvasRef.current;
          const ctx = c?.getContext("2d");
          if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
          if (!detection) {
            updateStatus("no face");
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
            if (matcherRef.current) {
              const best = matcherRef.current.findBestMatch(
                detection.descriptor,
              );
              if (best.label !== "unknown") {
                // 🔑 ambil userId dari label yang cocok
                const userId = labelToIdRef.current.get(best.label) ?? null;

                setLastMatch({
                  userId,
                  label: best.label,
                  distance: best.distance,
                  ts: new Date().toISOString(),
                });

                updateStatus(
                  `matched: ${best.label} (d=${best.distance.toFixed(3)})`,
                );

                if (userId !== null) {
                  postAttendance(userId, best.label, best.distance);
                } else {
                  console.warn(
                    "Matched label tidak ditemukan id-nya. Periksa konsistensi label di matcher.",
                  );
                }
                return;
              }
              updateStatus("face detected — unknown");
            } else {
              updateStatus("face detected (no matcher)");
            }
          } else {
            updateStatus("face low quality");
          }
        },
      });
    })();

    return () => {
      cancelled = true;
      stopLoop();
      if (startPromise) {
        startPromise.catch(() => null).finally(() => stop());
      } else {
        stop();
      }
    };
  }, [
    start,
    stop,
    startLoop,
    stopLoop,
    postAttendance,
    updateStatus,
    videoRef,
  ]);

  return (
    <div className="mx-auto grid max-w-3xl gap-4 p-4">
      <div className="relative w-full max-w-2xl">
        <video
          ref={videoRef}
          className="block h-[480px] w-[640px] max-w-full rounded bg-black"
          autoPlay
          muted
          playsInline
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-[480px] w-[640px] max-w-full"
        />
      </div>
      <div className="text-sm">
        <b>Status:</b> {status}
      </div>
      <div className="text-sm">
        <b>Last match:</b>{" "}
        {lastMatch
          ? `#${lastMatch.userId ?? "?"} ${lastMatch.label} @ ${
              lastMatch.ts
            } (d=${lastMatch.distance.toFixed(3)})`
          : "—"}
      </div>
    </div>
  );
}
