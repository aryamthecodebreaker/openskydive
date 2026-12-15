import type { OpenSkydiveBridge } from '../electron/preload.js';

declare global {
  interface Window {
    skydive: OpenSkydiveBridge;
  }
}

export {};
