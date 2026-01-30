"use client";
import React, { useState, useRef } from "react";
import { fileToDescriptor } from "@/utils/fileToDescriptor";
import { loadFaceApi } from "@/utils/face";
import type { CapturedDescriptor } from "@/types/descriptor";

type Props = {
  onCaptured: (descriptor: CapturedDescriptor) => void; // sama seperti FaceCapture
  className?: string;
  disabled?: boolean;
};

export default function FaceUpload({
  onCaptured,
  className,
  disabled,
}: Props) {
  const [status, setStatus] = useState("idle");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handlePick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Gagal membaca file"));
        }
      };
      reader.onerror = () => reject(new Error("Gagal membaca file"));
      reader.readAsDataURL(file);
    });

  const handleFile = async (file: File) => {
    try {
      setStatus("loading models...");
      await loadFaceApi(); // warm up (optional, fileToDescriptor juga load)
      setStatus("processing image...");

      // Preview
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);

      const [descResult, base64] = await Promise.all([
        fileToDescriptor(file, { minScore: 0.5 }),
        fileToBase64(file),
      ]);

      onCaptured({
        descriptor: descResult.descriptor,
        imageBase64: base64,
        fileName: file.name,
      });
      setStatus(`captured! score=${descResult.score.toFixed(2)}`);
    } catch (err: unknown) {
      setStatus(err instanceof Error ? err.message : "failed");
    }
  };

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleFile(file);
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <button
          onClick={handlePick}
          disabled={disabled}
          className="rounded bg-emerald-600 px-3 py-2 text-white disabled:opacity-60"
        >
          Upload Photo
        </button>
        <span className="text-sm text-slate-600">Status: {status}</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment" // di mobile boleh aktifkan kamera
        className="hidden"
        onChange={onChange}
      />

      {previewUrl && (
        <div className="mt-3">
          <img
            src={previewUrl}
            alt="preview"
            className="max-h-64 rounded border"
            onLoad={() => {
              // rapi: auto release objectURL setelah load
              if (previewUrl.startsWith("blob:")) {
                setTimeout(() => URL.revokeObjectURL(previewUrl), 1000);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
