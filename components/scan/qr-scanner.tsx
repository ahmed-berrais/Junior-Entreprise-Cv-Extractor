"use client";
// The camera viewfinder shared by the company scanner and the door scanner.
// Reads QR codes with the browser's own BarcodeDetector where it exists (Chrome, Android), and
// with jsQR everywhere else (iPhone Safari has no BarcodeDetector). jsQR was already in the repo
// for the tests, so no new library. The camera stops when the page is left.
//
// onCode returns "stop" when the page is done (it navigates away) or "continue" to keep scanning.
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window { BarcodeDetector?: new (options: { formats: string[] }) => Detector }
}

type State = "starting" | "scanning" | "denied" | "nocamera" | "failed";
const FRAME_MS = 120;   // ~8 reads a second: fast enough to feel instant, light on an old phone
const MAX_SIDE = 640;   // jsQR reads a downscaled frame; QR codes on a phone screen are big

export function QrScanner({ onCode, labels, busy }: {
  onCode: (text: string) => Promise<"stop" | "continue">;
  busy?: boolean;
  labels: { start: string; denied: string; deniedHint: string; noCamera: string; failed: string; aim: string };
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const paused = useRef(false);
  const [state, setState] = useState<State>("starting");

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  // Asks for the camera. State changes only happen in the promise's callbacks, never
  // synchronously, so the effect below can call it without an extra render.
  const open = useCallback(() => {
    const media = navigator.mediaDevices;
    const request = media?.getUserMedia
      ? media.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      : Promise.reject(new DOMException("no camera", "NotFoundError"));
    return request
      .then(async (s) => {
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play();
        }
        setState("scanning");
      })
      .catch((e: unknown) => {
        const name = e instanceof DOMException ? e.name : "";
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" ? "nocamera" : "failed");
      });
  }, []);

  const retry = () => { setState("starting"); void open(); };

  useEffect(() => {
    void open();
    return stop;
  }, [open, stop]);

  useEffect(() => {
    if (state !== "scanning") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const native = typeof window.BarcodeDetector === "function" ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
    let jsQR: typeof import("jsqr").default | null = null;

    async function read(): Promise<string | null> {
      const v = video.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return null;
      if (native) {
        const found = await native.detect(v).catch(() => []);
        return found[0]?.rawValue ?? null;
      }
      if (!ctx) return null;
      jsQR ??= (await import("jsqr")).default;
      const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
    }

    async function tick() {
      if (cancelled) return;
      if (!paused.current) {
        const text = await read();
        if (text && !cancelled) {
          paused.current = true;
          const next = await onCode(text);
          if (next === "stop") { stop(); return; }
          // Same code still in view: wait a moment before reading again, so it isn't sent twice.
          setTimeout(() => { paused.current = false; }, 1500);
        }
      }
      timer = setTimeout(tick, FRAME_MS);
    }
    void tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [state, onCode, stop]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#0B1020] sm:aspect-[4/3]">
        <video ref={video} muted playsInline className={`size-full object-cover ${state === "scanning" ? "" : "invisible"}`} />
        {state === "scanning" && (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className={`relative size-[62%] max-w-72 ${busy ? "opacity-40" : ""}`}>
              {["left-0 top-0 border-l-4 border-t-4 rounded-tl-xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-xl",
                "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-xl"].map((c) => (
                <span key={c} className={`absolute size-10 border-accent ${c}`} />
              ))}
              <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-accent/80 shadow-[0_0_12px_2px_rgba(244,180,0,0.6)]" />
            </div>
          </div>
        )}
        {state !== "scanning" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            {state === "starting" ? <Camera className="size-10 animate-pulse opacity-70" aria-hidden /> : <CameraOff className="size-10 opacity-80" aria-hidden />}
            {state === "denied" && <><p className="font-semibold">{labels.denied}</p><p className="max-w-sm text-sm text-white/75">{labels.deniedHint}</p></>}
            {state === "nocamera" && <p className="max-w-sm text-sm">{labels.noCamera}</p>}
            {state === "failed" && <p className="max-w-sm text-sm">{labels.failed}</p>}
            {state !== "starting" && <Button type="button" variant="secondary" onClick={retry} className="min-h-11">{labels.start}</Button>}
          </div>
        )}
      </div>
      {state === "scanning" && <p className="text-center text-sm text-muted-foreground">{labels.aim}</p>}
    </div>
  );
}
