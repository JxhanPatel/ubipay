import '@testing-library/jest-dom';
import { Buffer } from 'node:buffer';

// Vitest's jsdom realm exposes a different Uint8Array constructor. ethers v6
// rejects Node Buffer/Uint8Array values when the globals come from different
// realms, so restore the native constructor before test modules import ethers.
const NativeUint8Array = Object.getPrototypeOf(Buffer.prototype).constructor;
Object.defineProperty(globalThis, 'Uint8Array', {
  value: NativeUint8Array,
  configurable: true,
  writable: true,
});

if (typeof globalThis.requestAnimationFrame !== 'function') {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number =>
    setTimeout(() => callback(Date.now()), 16) as unknown as number;
}

if (typeof globalThis.cancelAnimationFrame !== 'function') {
  globalThis.cancelAnimationFrame = (handle: number): void => {
    clearTimeout(handle);
  };
}