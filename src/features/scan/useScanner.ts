import { useCallback, useEffect, useRef, useState } from 'react';
import type { BarcodeDetectorCtor } from '../app/assets';

export type UseScannerOptions = {
  active: boolean;
  /** Return true when the decoded payload was accepted by the caller. */
  onDecode: (decodedValue: string) => boolean | Promise<boolean>;
};

type ScannerControls = {
  stop: () => void;
};

const READINESS_TIMEOUT_MS = 10_000;

export function useScanner({ active, onDecode }: UseScannerOptions) {
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannerSuccess, setScannerSuccess] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const loopTimerRef = useRef<number | null>(null);
  const readinessFrameRef = useRef<number | null>(null);
  const readinessTimeoutRef = useRef<number | null>(null);
  const controlsRef = useRef<ScannerControls | null>(null);
  const generationRef = useRef(0);
  const startingRef = useRef(false);
  const onDecodeRef = useRef(onDecode);
  onDecodeRef.current = onDecode;

  const clearScheduledWork = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (readinessFrameRef.current !== null) {
      window.cancelAnimationFrame(readinessFrameRef.current);
      readinessFrameRef.current = null;
    }
    if (readinessTimeoutRef.current !== null) {
      window.clearTimeout(readinessTimeoutRef.current);
      readinessTimeoutRef.current = null;
    }
  }, []);

  const stopResources = useCallback(() => {
    clearScheduledWork();
    controlsRef.current?.stop();
    controlsRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [clearScheduledWork]);

  const stop = useCallback((resetSuccess = true) => {
    generationRef.current += 1;
    startingRef.current = false;
    stopResources();
    if (resetSuccess) {
      setScannerSuccess(false);
    }
    setTorchOn(false);
  }, [stopResources]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      // Torch can fail on some devices/browsers — scanning continues without it.
    }
  }, [torchOn]);

  const start = useCallback(async () => {
    if (startingRef.current || !videoRef.current) return;
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScannerError('Camera scanning is not supported in this browser.');
      return;
    }

    startingRef.current = true;
    const generation = ++generationRef.current;
    setScannerError(null);
    setScannerSuccess(false);

    const isCurrent = () => generation === generationRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (!isCurrent()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const videoTrack = stream.getTracks()[0];
      const caps = (videoTrack?.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorchSupported(Boolean(caps.torch));

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();

      await new Promise<void>((resolve, reject) => {
        const checkReady = () => {
          if (!isCurrent()) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
          }
          if (video.readyState >= video.HAVE_ENOUGH_DATA) {
            resolve();
            return;
          }
          readinessFrameRef.current = window.requestAnimationFrame(checkReady);
        };
        readinessTimeoutRef.current = window.setTimeout(() => {
          reject(new Error('Camera did not become ready in time.'));
        }, READINESS_TIMEOUT_MS);
        checkReady();
      });
      if (!isCurrent()) return;

      const BarcodeDetectorConstructor = (window as Window & typeof globalThis & {
        BarcodeDetector?: BarcodeDetectorCtor;
      }).BarcodeDetector;

      if (BarcodeDetectorConstructor) {
        const detector = new BarcodeDetectorConstructor({ formats: ['qr_code'] });
        const detectLoop = async () => {
          if (!isCurrent() || !videoRef.current) return;
          try {
            const detected = await detector.detect(videoRef.current);
            const firstResult = detected[0]?.rawValue?.trim();
            if (firstResult) {
              const accepted = await onDecodeRef.current(firstResult);
              if (accepted) {
                setScannerSuccess(true);
                stop(false);
                return;
              }
            }
          } catch {
            // Ignore individual frame failures and keep scanning.
          }
          if (isCurrent()) {
            loopTimerRef.current = window.setTimeout(() => void detectLoop(), 700);
          }
        };
        void detectLoop();
        return;
      }

      const { BrowserQRCodeReader } = await import('@zxing/browser');
      if (!isCurrent()) return;
      const reader = new BrowserQRCodeReader();
      let processing = false;
      const controls = await reader.decodeFromStream(stream, video, (result) => {
        if (!isCurrent() || processing) return;
        const text = typeof result?.getText === 'function' ? result.getText().trim() : '';
        if (!text) return;
        processing = true;
        void Promise.resolve(onDecodeRef.current(text))
          .then((accepted) => {
            if (!isCurrent()) return;
            if (accepted) {
              setScannerSuccess(true);
              stop(false);
            } else {
              processing = false;
            }
          })
          .catch((error) => {
            if (!isCurrent()) return;
            setScannerError(error instanceof Error ? error.message : 'Unable to read QR code.');
            processing = false;
          });
      });
      if (!isCurrent()) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
    } catch (error) {
      if (!isCurrent()) return;
      const message = error instanceof Error && error.message === 'Camera did not become ready in time.'
        ? 'Camera did not become ready in time.'
        : 'Camera permission was denied or no camera is available.';
      setScannerError(message);
      stopResources();
    } finally {
      if (isCurrent()) {
        startingRef.current = false;
      }
    }
  }, [stop, stopResources]);

  useEffect(() => {
    if (active) {
      void start();
    } else {
      stop();
    }
    return () => {
      stop();
    };
  }, [active, start, stop]);

  return {
    scannerError,
    scannerSuccess,
    videoRef,
    restart: start,
    stop,
    torchSupported,
    torchOn,
    toggleTorch,
  };
}