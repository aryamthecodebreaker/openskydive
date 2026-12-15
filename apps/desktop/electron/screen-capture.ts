import crypto from 'node:crypto';
import { desktopCapturer, screen } from 'electron';
import type { ScreenBounds } from './input-controller.js';

export interface CapturedFrame {
  jpegBase64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  bounds: ScreenBounds;
  hash: string;
  changed: boolean;
  capturedAt: number;
}

export class ScreenCaptureEngine {
  private lastHash = '';

  public getPrimaryBounds(): ScreenBounds {
    const primary = screen.getPrimaryDisplay();
    return {
      x: primary.bounds.x,
      y: primary.bounds.y,
      width: primary.bounds.width,
      height: primary.bounds.height,
      scaleFactor: primary.scaleFactor || 1,
    };
  }

  public async capturePrimary(maxWidth = 1024, quality = 68): Promise<CapturedFrame> {
    const bounds = this.getPrimaryBounds();
    const aspect = bounds.height / Math.max(1, bounds.width);
    const targetWidth = Math.min(bounds.width, maxWidth);
    const targetHeight = Math.max(1, Math.round(targetWidth * aspect));

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: targetWidth, height: targetHeight },
      fetchWindowIcons: false,
    });

    const primarySource = sources[0];
    if (!primarySource) {
      throw new Error('Unable to access primary display. Check Screen Recording permissions.');
    }

    const jpegBuf = primarySource.thumbnail.toJPEG(quality);
    const hash = crypto.createHash('sha1').update(jpegBuf).digest('hex');
    const changed = hash !== this.lastHash;
    this.lastHash = hash;

    return {
      jpegBase64: jpegBuf.toString('base64'),
      mimeType: 'image/jpeg',
      width: targetWidth,
      height: targetHeight,
      bounds,
      hash,
      changed,
      capturedAt: Date.now(),
    };
  }
}
