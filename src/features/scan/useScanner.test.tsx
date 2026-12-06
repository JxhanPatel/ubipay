import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScanner } from './useScanner';
import { createDeferred } from '../../test/asyncTestUtils';

const makeTrack = () => ({ stop: vi.fn() });
const makeStream = () => {
  const track = makeTrack();
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track };
};
const makeVideo = () => ({
  srcObject: null,
  readyState: 2,
  HAVE_ENOUGH_DATA: 2,
  play: vi.fn().mockResolvedValue(undefined),
}) as unknown as HTMLVideoElement;

describe('useScanner lifecycle', () => {
  const getUserMedia = vi.fn();

  beforeEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });
    (window as Window & typeof globalThis & { BarcodeDetector?: unknown }).BarcodeDetector =
      class {
        detect = vi.fn().mockResolvedValue([]);
      };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (window as Window & typeof globalThis & { BarcodeDetector?: unknown }).BarcodeDetector;
  });

  it('starts once, survives callback identity changes, and stops tracks on unmount', async () => {
    const { stream, track } = makeStream();
    getUserMedia.mockResolvedValue(stream);
    const firstDecode = vi.fn(() => true);
    const { result, rerender, unmount } = renderHook(
      ({ active, onDecode }) => useScanner({ active, onDecode }),
      { initialProps: { active: false, onDecode: firstDecode } },
    );
    result.current.videoRef.current = makeVideo();

    rerender({ active: true, onDecode: firstDecode });
    await act(async () => {
      await vi.waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    });

    rerender({ active: true, onDecode: vi.fn(() => true) });
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    unmount();
    expect(track.stop).toHaveBeenCalled();
  });

  it('sets success and stops the stream after an accepted decode', async () => {
    const { stream, track } = makeStream();
    getUserMedia.mockResolvedValue(stream);
    (window as Window & typeof globalThis & { BarcodeDetector?: unknown }).BarcodeDetector =
      class {
        detect = vi.fn().mockResolvedValue([{ rawValue: 'arcpay://pay?id=jxhan.arc' }]);
      };

    const { result, rerender } = renderHook(
      ({ active, onDecode }) => useScanner({ active, onDecode }),
      { initialProps: { active: false, onDecode: () => true } },
    );
    result.current.videoRef.current = makeVideo();
    rerender({ active: true, onDecode: () => true });

    await vi.waitFor(() => expect(result.current.scannerSuccess).toBe(true));
    expect(track.stop).toHaveBeenCalled();
  });

  it('stops a stream that arrives after the scanner was closed', async () => {
    const gate = createDeferred<MediaStream>();
    const { stream, track } = makeStream();
    getUserMedia.mockReturnValue(gate.promise);

    const { result, rerender } = renderHook(
      ({ active, onDecode }) => useScanner({ active, onDecode }),
      { initialProps: { active: false, onDecode: () => true } },
    );
    result.current.videoRef.current = makeVideo();
    rerender({ active: true, onDecode: () => true });
    rerender({ active: false, onDecode: () => true });

    await act(async () => {
      gate.resolve(stream);
      await gate.promise;
    });

    expect(track.stop).toHaveBeenCalled();
  });
});