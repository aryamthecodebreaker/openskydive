import crypto from 'node:crypto';
import { desktopCapturer, screen, type Display } from 'electron';
import type { ScreenBounds } from './input-controller.js';

export interface CapturedFrame {
  jpegBase64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  bounds: ScreenBounds;
  displayId: string;
  hash: string;
  changed: boolean;
  capturedAt: number;
}

export class ScreenCaptureEngine {
  private lastHash = '';

  public getActiveDisplay(): Display {
    try {
      const cursor = screen.getCursorScreenPoint();
      return screen.getDisplayNearestPoint(cursor);
    } catch {
      return screen.getPrimaryDisplay();
    }
  }

  public getPrimaryBounds(): ScreenBounds {
    const display = this.getActiveDisplay();
    return {
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      scaleFactor: display.scaleFactor || 1,
    };
  }

  public async capturePrimary(maxWidth = 1024, quality = 68): Promise<CapturedFrame> {
    const display = this.getActiveDisplay();
    const bounds: ScreenBounds = {
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      scaleFactor: display.scaleFactor || 1,
    };

    const aspect = bounds.height / Math.max(1, bounds.width);
    const targetWidth = Math.min(bounds.width, maxWidth);
    const targetHeight = Math.max(1, Math.round(targetWidth * aspect));

    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: targetWidth, height: targetHeight },
      fetchWindowIcons: false,
    });

    const targetDisplayId = String(display.id);
    const matched =
      sources.find((s) => s.display_id === targetDisplayId) ?? sources[0];

    if (!matched) {
      throw new Error('Unable to access display. Check Screen Recording permissions.');
    }

    const jpegBuf = matched.thumbnail.toJPEG(quality);
    const hash = crypto.createHash('sha1').update(jpegBuf).digest('hex');
    const changed = hash !== this.lastHash;
    this.lastHash = hash;

    return {
      jpegBase64: jpegBuf.toString('base64'),
      mimeType: 'image/jpeg',
      width: targetWidth,
      height: targetHeight,
      bounds,
      displayId: targetDisplayId,
      hash,
      changed,
      capturedAt: Date.now(),
    };
  }
}
