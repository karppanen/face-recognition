import { useCallback, useRef } from "react";
import type * as faceapiNS from "@vladmandic/face-api";

type TickArgs = {
  faceapi: typeof faceapiNS | null;
  video: HTMLVideoElement | null;
  canvas: HTMLCanvasElement | null;
  onDetect: (args: {
    detection: faceapiNS.WithFaceDescriptor<
      faceapiNS.WithFaceLandmarks<{
        detection: faceapiNS.FaceDetection;
      }>
    > | null;
    displaySize: { width: number; height: number };
  }) => Promise<void> | void;
  fps?: number;
};

export default function useFaceLoop() {
  const stopRef = useRef(false);

  const startLoop = useCallback(
    ({ faceapi, video, canvas, onDetect, fps = 10 }: TickArgs) => {
      stopRef.current = false;
      const tick = async () => {
        if (stopRef.current) return;
        if (
          !faceapi ||
          !video ||
          video.paused ||
          video.ended ||
          video.videoWidth === 0
        ) {
          setTimeout(tick, 1000 / fps);
          return;
        }
        const displaySize = {
          width: video.videoWidth,
          height: video.videoHeight,
        };
        if (canvas) {
          if (canvas.width !== displaySize.width)
            canvas.width = displaySize.width;
          if (canvas.height !== displaySize.height)
            canvas.height = displaySize.height;
        }
        await onDetect({
          detection:
            (await faceapi
              .detectSingleFace(
                video,
                new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }),
              )
              .withFaceLandmarks()
              .withFaceDescriptor()) ?? null,
          displaySize,
        });
        setTimeout(tick, 1000 / fps);
      };
      setTimeout(tick, 500); // warmup
    },
    [],
  );

  const stopLoop = useCallback(() => {
    stopRef.current = true;
  }, []);
  return { startLoop, stopLoop };
}
