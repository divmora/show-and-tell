import { VideoClickEffectsConfig, VideoClickStyle } from '../types';

interface ActiveClickEffect {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  color: string;
  maxRadius: number;
  style: VideoClickStyle;
}

/** Minimal shape of the pointer events the compositor reacts to. */
interface PointerLike {
  isTrusted: boolean;
  clientX: number;
  clientY: number;
  button: number;
}

/**
 * Largest relative difference between the video's aspect ratio and the page viewport's
 * aspect ratio for which a click is still drawn. Tab capture matches the viewport exactly;
 * anything further off means the video is not (only) this page.
 */
const ASPECT_RATIO_TOLERANCE = 0.03;

const FRAME_INTERVAL_MS = 1000 / 30;

/**
 * Worker source for a background ticker. Timers in hidden tabs are throttled to about
 * one call per second; timers inside a dedicated worker are not, so the compositor keeps
 * producing frames while the user is on another tab.
 */
const TICKER_WORKER_SOURCE = `let id; onmessage = (e) => { clearInterval(id); if (e.data > 0) { id = setInterval(() => postMessage(0), e.data); } };`;

/**
 * VideoClickCompositor
 *
 * Intercepts in-page mouse click pointer events on the host website and composites
 * animated click feedback ('dot' or 'ripple') directly into the recorded video stream
 * using an offscreen canvas pipeline.
 *
 * Guarantees:
 * 1. Zero screen disturbance: No DOM elements or ripple overlays appear on the user's live monitor.
 * 2. Zero false positives: Strictly checks trusted pointer events (e.isTrusted); keyboard navigation
 *    or parked cursors will never trigger false effects.
 * 3. Accurate placement: effects are only drawn when the recording is of this browser tab, where
 *    page coordinates map 1:1 onto the video. Whole-screen and window captures are bypassed, because
 *    the page's position inside them cannot be known reliably.
 * 4. Audio passthrough: Preserves and attaches all incoming audio tracks.
 */
export class VideoClickCompositor {
  private canvas?: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D | null;
  private screenVideo?: HTMLVideoElement;
  private animationId?: number;
  private timerId?: number;
  private ticker?: Worker;
  private tickerUrl?: string;
  private isRunning = false;
  private compositedStream?: MediaStream;

  private activeEffects: ActiveClickEffect[] = [];
  private pointerListenerBound = false;
  private visibilityHandler?: () => void;
  private trackEndedHandler?: () => void;

  /**
   * @param displayStream stream to draw effects onto (the screen capture, or the camera-composited stream).
   * @param options click effect styling.
   * @param captureSurface the `displaySurface` the user picked ('browser' | 'window' | 'monitor').
   *   Pass it when `displayStream` is a derived stream that no longer reports it; otherwise it is
   *   read from `displayStream`'s video track.
   */
  constructor(
    private displayStream: MediaStream,
    private options: VideoClickEffectsConfig = {},
    private captureSurface?: string
  ) {}

  /** True while effects are being composited into the output stream. */
  public get active(): boolean {
    return this.isRunning;
  }

  /**
   * Starts the offscreen canvas compositing loop and returns the enhanced MediaStream.
   * Returns the input stream unchanged when effects cannot be placed accurately.
   */
  public start(): MediaStream {
    if (typeof document === 'undefined') return this.displayStream;

    // If style is explicitly 'none', bypass compositing completely
    if (this.options.style === 'none') {
      return this.displayStream;
    }

    const screenTrack = this.displayStream.getVideoTracks()[0];
    const settings = screenTrack?.getSettings?.();
    const surface = this.captureSurface ?? (settings as { displaySurface?: string } | undefined)?.displaySurface;

    // Page coordinates only line up with the video when this tab itself is captured.
    if (surface && surface !== 'browser') {
      console.warn(
        `[ShowAndTell] videoClickEffects needs a browser-tab capture; the user shared a ${surface}, so click effects are not drawn into this recording.`
      );
      return this.displayStream;
    }

    const canvas = document.createElement('canvas');
    if (typeof canvas.captureStream !== 'function') {
      return this.displayStream;
    }

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });

    // Video element to consume display stream for canvas rendering
    this.screenVideo = document.createElement('video');
    this.screenVideo.autoplay = true;
    this.screenVideo.muted = true;
    this.screenVideo.playsInline = true;
    this.screenVideo.srcObject = this.displayStream;
    this.screenVideo.play?.()?.catch?.(() => {});

    // Resolve resolution and frame rate from the screen track
    const width = settings?.width || 1920;
    const height = settings?.height || 1080;
    const frameRate = Math.min(60, Math.max(30, settings?.frameRate || 30));

    canvas.width = width;
    canvas.height = height;

    // Track in-page pointer events on window
    this.bindPointerTracking();

    // Switch between animation frames (visible) and the background ticker (hidden)
    this.visibilityHandler = () => {
      if (!this.isRunning) return;
      this.scheduleNextFrame();
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    if (screenTrack) {
      this.trackEndedHandler = () => {
        this.destroy();
      };
      screenTrack.addEventListener('ended', this.trackEndedHandler);
    }

    this.isRunning = true;
    this.renderLoop();
    if (this.isHidden()) this.scheduleNextFrame();

    // Produce output stream with captured canvas
    this.compositedStream = canvas.captureStream(frameRate);

    // Attach any audio tracks from original stream
    const audioTracks = this.displayStream.getAudioTracks();
    if (audioTracks.length > 0) {
      if (typeof this.compositedStream.addTrack === 'function') {
        for (const track of audioTracks) {
          this.compositedStream.addTrack(track);
        }
      } else if (typeof MediaStream !== 'undefined') {
        this.compositedStream = new MediaStream([
          this.compositedStream.getVideoTracks()[0],
          ...audioTracks
        ]);
      }
    }

    return this.compositedStream;
  }

  /**
   * Tracks in-page pointer events on the host website.
   */
  private bindPointerTracking(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('pointerdown', this.onPointerDown, { capture: true, passive: true });
    this.pointerListenerBound = true;
  }

  /**
   * Maps a trusted in-page click from viewport CSS coordinates to video canvas pixels.
   */
  private onPointerDown = (e: PointerLike): void => {
    // 1. Strictly verify trusted user event (filters keyboard and scripted dispatches)
    if (!e.isTrusted) return;
    if (!this.canvas) return;

    const viewportWidth = window.innerWidth || 1;
    const viewportHeight = window.innerHeight || 1;

    // 2. Skip when the video isn't shaped like this page (e.g. another tab or a resized window)
    const videoAspect = this.canvas.width / this.canvas.height;
    const viewportAspect = viewportWidth / viewportHeight;
    if (Math.abs(videoAspect - viewportAspect) / viewportAspect > ASPECT_RATIO_TOLERANCE) {
      return;
    }

    // 3. Scale viewport coordinates (clientX, clientY) to video canvas dimensions
    const x = e.clientX * (this.canvas.width / viewportWidth);
    const y = e.clientY * (this.canvas.height / viewportHeight);

    // 4. Determine color based on left click vs right click
    const isRightClick = e.button === 2;
    const color = isRightClick
      ? (this.options.rightClickColor || '#f59e0b')
      : (this.options.color || '#3b82f6');

    this.triggerEffect(x, y, color);
  };

  /**
   * Manually or programmatically triggers a click effect at video coordinates (x, y).
   */
  public triggerEffect(x: number, y: number, color?: string, style?: VideoClickStyle): void {
    if (!this.isRunning) return;
    const effectiveStyle = style || this.options.style || 'ripple';
    if (effectiveStyle === 'none') return;

    const isDot = effectiveStyle === 'dot';
    const defaultRadius = isDot ? 12 : 48;
    const defaultDuration = isDot ? 180 : 450;

    this.activeEffects.push({
      x,
      y,
      startTime: performance.now(),
      duration: this.options.durationMs ?? defaultDuration,
      color: color || this.options.color || '#3b82f6',
      maxRadius: this.options.radius ?? defaultRadius,
      style: effectiveStyle
    });
  }

  /**
   * Main rendering loop drawing the background video and active click effects.
   */
  private renderLoop = (): void => {
    if (!this.isRunning || !this.ctx || !this.canvas || !this.screenVideo) return;

    if (this.screenVideo.paused) {
      this.screenVideo.play?.()?.catch?.(() => {});
    }

    // Dynamically adjust canvas dimensions to match incoming video frames
    if (
      this.screenVideo.videoWidth &&
      (this.canvas.width !== this.screenVideo.videoWidth || this.canvas.height !== this.screenVideo.videoHeight)
    ) {
      this.canvas.width = this.screenVideo.videoWidth;
      this.canvas.height = this.screenVideo.videoHeight;
    }

    const width = this.canvas.width;
    const height = this.canvas.height;

    // 1. Draw current screen video frame
    if (this.screenVideo.readyState >= 2) {
      this.ctx.drawImage(this.screenVideo, 0, 0, width, height);
    }

    // 2. Draw active click effects
    const now = performance.now();
    const survivingEffects: ActiveClickEffect[] = [];

    for (const effect of this.activeEffects) {
      const elapsed = now - effect.startTime;
      if (elapsed < effect.duration) {
        survivingEffects.push(effect);
        const progress = Math.max(0, Math.min(1, elapsed / effect.duration));

        this.ctx.save();

        if (effect.style === 'dot') {
          // Minimalist CleanShot-style click dot
          const easeOut = Math.sin((progress * Math.PI) / 2);
          const currentRadius = effect.maxRadius * (0.85 + 0.15 * easeOut);
          const alpha = 1 - Math.pow(progress, 1.4);

          // Contrast backdrop halo
          this.ctx.beginPath();
          this.ctx.arc(effect.x, effect.y, currentRadius + 1.5, 0, Math.PI * 2);
          this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
          this.ctx.lineWidth = 1.5;
          this.ctx.globalAlpha = alpha;
          this.ctx.stroke();

          // Solid filled dot
          this.ctx.beginPath();
          this.ctx.arc(effect.x, effect.y, currentRadius, 0, Math.PI * 2);
          this.ctx.fillStyle = effect.color;
          this.ctx.globalAlpha = alpha * 0.92;
          this.ctx.fill();

          // Crisp inner border
          this.ctx.beginPath();
          this.ctx.arc(effect.x, effect.y, currentRadius, 0, Math.PI * 2);
          this.ctx.strokeStyle = effect.color;
          this.ctx.lineWidth = 2;
          this.ctx.globalAlpha = alpha;
          this.ctx.stroke();
        } else {
          // Expanding ripple wave
          const easeOut = 1 - Math.pow(1 - progress, 2);
          const currentRadius = 6 + (effect.maxRadius - 6) * easeOut;
          const alpha = (1 - progress) * 0.85;

          // Translucent inner wave
          this.ctx.beginPath();
          this.ctx.arc(effect.x, effect.y, currentRadius, 0, Math.PI * 2);
          this.ctx.fillStyle = effect.color;
          this.ctx.globalAlpha = alpha * 0.22;
          this.ctx.fill();

          // Expanding crisp outer ring
          this.ctx.beginPath();
          this.ctx.arc(effect.x, effect.y, currentRadius, 0, Math.PI * 2);
          this.ctx.strokeStyle = effect.color;
          this.ctx.lineWidth = Math.max(1.5, 3.5 * (1 - progress * 0.6));
          this.ctx.globalAlpha = alpha;
          this.ctx.stroke();
        }

        this.ctx.restore();
      }
    }

    this.activeEffects = survivingEffects;

    // 3. Schedule next frame (only while visible; the background ticker drives hidden frames)
    if (!this.isHidden()) {
      this.scheduleNextFrame();
    }
  };

  private isHidden(): boolean {
    return typeof document !== 'undefined' && document.hidden;
  }

  /**
   * Arms exactly one frame source: requestAnimationFrame while visible, the worker ticker
   * (or a timer fallback) while hidden.
   */
  private scheduleNextFrame(): void {
    this.cancelScheduledFrame();
    if (!this.isRunning) return;

    if (this.isHidden()) {
      if (this.startTicker()) return;
      this.timerId = window.setTimeout(() => {
        this.timerId = undefined;
        this.renderLoop();
        if (this.isHidden()) this.scheduleNextFrame();
      }, FRAME_INTERVAL_MS);
      return;
    }

    if (typeof requestAnimationFrame !== 'undefined') {
      this.animationId = requestAnimationFrame(this.renderLoop);
    } else {
      this.timerId = window.setTimeout(this.renderLoop, FRAME_INTERVAL_MS);
    }
  }

  private cancelScheduledFrame(): void {
    if (this.animationId !== undefined) {
      cancelAnimationFrame(this.animationId);
      this.animationId = undefined;
    }
    if (this.timerId !== undefined) {
      clearTimeout(this.timerId);
      this.timerId = undefined;
    }
    this.ticker?.postMessage(0);
  }

  /**
   * Starts the worker ticker. Returns false when workers are unavailable or blocked
   * (for example by the host page's Content Security Policy).
   */
  private startTicker(): boolean {
    if (!this.ticker) {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL?.createObjectURL !== 'function') {
        return false;
      }
      try {
        this.tickerUrl = URL.createObjectURL(new Blob([TICKER_WORKER_SOURCE], { type: 'text/javascript' }));
        this.ticker = new Worker(this.tickerUrl);
      } catch {
        this.releaseTicker();
        return false;
      }
      this.ticker.onmessage = () => {
        if (this.isRunning && this.isHidden()) this.renderLoop();
      };
      this.ticker.onerror = () => {
        // Blocked after creation: fall back to timers for the rest of the session.
        this.releaseTicker();
        if (this.isRunning) this.scheduleNextFrame();
      };
    }
    this.ticker.postMessage(FRAME_INTERVAL_MS);
    return true;
  }

  private releaseTicker(): void {
    this.ticker?.terminate();
    this.ticker = undefined;
    if (this.tickerUrl) {
      URL.revokeObjectURL(this.tickerUrl);
      this.tickerUrl = undefined;
    }
  }

  /**
   * Cleans up all DOM listeners, media stream tracks, and resources.
   */
  public destroy(): void {
    this.isRunning = false;
    this.cancelScheduledFrame();
    this.releaseTicker();

    if (this.pointerListenerBound && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.onPointerDown, true);
      this.pointerListenerBound = false;
    }

    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = undefined;
    }

    if (this.trackEndedHandler) {
      const screenTrack = this.displayStream?.getVideoTracks?.()[0];
      screenTrack?.removeEventListener('ended', this.trackEndedHandler);
      this.trackEndedHandler = undefined;
    }

    if (this.screenVideo) {
      this.screenVideo.pause();
      this.screenVideo.srcObject = null;
      this.screenVideo = undefined;
    }

    if (this.compositedStream) {
      this.compositedStream.getTracks().forEach((track) => track.stop());
      this.compositedStream = undefined;
    }

    this.activeEffects = [];
    this.canvas = undefined;
    this.ctx = undefined;
  }
}
