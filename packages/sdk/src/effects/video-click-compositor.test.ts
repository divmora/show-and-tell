import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { VideoClickCompositor } from './video-click-compositor';

type Internals = {
  onPointerDown: (e: { isTrusted: boolean; clientX: number; clientY: number; button: number }) => void;
  renderLoop: () => void;
  activeEffects: unknown[];
  timerId?: number;
};

const internals = (c: VideoClickCompositor) => c as unknown as Internals;

const click = (clientX: number, clientY: number, button = 0) => ({ isTrusted: true, clientX, clientY, button });

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
}

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    FakeWorker.instances.push(this);
  }
}

describe('VideoClickCompositor', () => {
  let screenTrack: any;
  let audioTrack: any;
  let screenStream: any;
  let compositor: VideoClickCompositor | undefined;
  let fakeCtx: any;
  const originalInnerWidth = window.innerWidth;
  const originalInnerHeight = window.innerHeight;

  const makeStream = (displaySurface?: string) => {
    screenTrack = {
      kind: 'video',
      getSettings: () => ({ width: 1920, height: 1080, frameRate: 30, ...(displaySurface ? { displaySurface } : {}) }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      stop: vi.fn()
    };
    screenStream = {
      getVideoTracks: () => [screenTrack],
      getAudioTracks: () => [audioTrack],
      getTracks: () => [screenTrack, audioTrack]
    };
    return screenStream;
  };

  beforeEach(() => {
    audioTrack = { kind: 'audio', addEventListener: vi.fn(), removeEventListener: vi.fn(), stop: vi.fn() };
    makeStream('browser');
    setViewport(960, 540); // same 16:9 shape as the 1920x1080 capture
    setHidden(false);
    FakeWorker.instances = [];

    HTMLCanvasElement.prototype.captureStream = vi.fn().mockImplementation(() => {
      const outTrack = { kind: 'video', stop: vi.fn() };
      const tracks: any[] = [outTrack];
      return {
        getVideoTracks: () => [outTrack],
        getAudioTracks: () => tracks.filter(t => t.kind === 'audio'),
        getTracks: () => [...tracks],
        addTrack: vi.fn((t) => tracks.push(t))
      };
    });

    fakeCtx = {
      save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), stroke: vi.fn(), fill: vi.fn(), drawImage: vi.fn()
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx);
    HTMLVideoElement.prototype.play = vi.fn().mockResolvedValue(undefined);
    HTMLVideoElement.prototype.pause = vi.fn();
  });

  afterEach(() => {
    compositor?.destroy();
    compositor = undefined;
    setViewport(originalInnerWidth, originalInnerHeight);
    delete (document as any).hidden;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bypasses compositing completely when style is "none"', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'none' });
    expect(compositor.start()).toBe(screenStream);
    expect(compositor.active).toBe(false);
  });

  it.each(['monitor', 'window'])('bypasses and warns when the user shares a %s', (surface) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    compositor = new VideoClickCompositor(makeStream(surface), { style: 'ripple' });
    const addListener = vi.spyOn(window, 'addEventListener');

    expect(compositor.start()).toBe(screenStream);
    expect(compositor.active).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(surface));
    expect(addListener).not.toHaveBeenCalledWith('pointerdown', expect.anything(), expect.anything());
  });

  it('uses the capture surface passed in over the stream it draws on', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    // e.g. a camera-composited canvas stream that no longer reports a surface
    compositor = new VideoClickCompositor(makeStream(), { style: 'ripple' }, 'monitor');
    expect(compositor.start()).toBe(screenStream);
    expect(compositor.active).toBe(false);
  });

  it('composites a browser-tab capture and forwards audio tracks', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    const outputStream = compositor.start();

    expect(outputStream).not.toBe(screenStream);
    expect(compositor.active).toBe(true);
    expect(outputStream.addTrack).toHaveBeenCalledWith(audioTrack);
  });

  it('composites when the browser does not report a surface', () => {
    compositor = new VideoClickCompositor(makeStream(), { style: 'ripple' });
    expect(compositor.start()).not.toBe(screenStream);
    expect(compositor.active).toBe(true);
  });

  it('maps page coordinates onto video pixels', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple', color: '#3b82f6' });
    compositor.start();
    const triggerSpy = vi.spyOn(compositor, 'triggerEffect');

    internals(compositor).onPointerDown(click(50, 100));

    // 960x540 viewport -> 1920x1080 video: everything doubles
    expect(triggerSpy).toHaveBeenCalledWith(100, 200, '#3b82f6');
  });

  it('uses rightClickColor for right clicks', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'dot', color: '#3b82f6', rightClickColor: '#ec4899' });
    compositor.start();
    const triggerSpy = vi.spyOn(compositor, 'triggerEffect');

    internals(compositor).onPointerDown(click(50, 50, 2));

    expect(triggerSpy).toHaveBeenCalledWith(100, 100, '#ec4899');
  });

  it('skips clicks when the video is not shaped like the page', () => {
    setViewport(1024, 768); // 4:3 page, 16:9 video: not this tab
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    compositor.start();
    const triggerSpy = vi.spyOn(compositor, 'triggerEffect');

    internals(compositor).onPointerDown(click(50, 50));

    expect(triggerSpy).not.toHaveBeenCalled();
  });

  it('ignores untrusted / synthetic events', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    compositor.start();
    const triggerSpy = vi.spyOn(compositor, 'triggerEffect');

    // A real dispatched event is untrusted in jsdom, as scripted events are in browsers
    window.dispatchEvent(new MouseEvent('pointerdown', { clientX: 50, clientY: 50, button: 0 }));
    internals(compositor).onPointerDown({ ...click(50, 50), isTrusted: false });

    expect(triggerSpy).not.toHaveBeenCalled();
  });

  it('draws the effect at the mapped position', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple', radius: 40 });
    compositor.start();
    fakeCtx.arc.mockClear();

    internals(compositor).onPointerDown(click(480, 270)); // centre of the page
    internals(compositor).renderLoop();

    expect(fakeCtx.arc).toHaveBeenCalledWith(960, 540, expect.any(Number), 0, Math.PI * 2);
  });

  it('keeps rendering through a worker ticker while the tab is hidden', () => {
    vi.stubGlobal('Worker', FakeWorker);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ticker');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    compositor.start();

    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));

    const worker = FakeWorker.instances[0];
    expect(worker).toBeDefined();
    expect(worker.postMessage).toHaveBeenLastCalledWith(1000 / 30);

    internals(compositor).onPointerDown(click(10, 10));
    fakeCtx.arc.mockClear();
    worker.onmessage?.();
    expect(fakeCtx.arc).toHaveBeenCalled();

    // Visible again: the ticker is stopped and animation frames take over
    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(worker.postMessage).toHaveBeenLastCalledWith(0);

    compositor.destroy();
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('falls back to a timer when workers are blocked', () => {
    vi.stubGlobal('Worker', class {
      constructor() {
        throw new DOMException('blocked by CSP', 'SecurityError');
      }
    });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ticker');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    compositor.start();

    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(internals(compositor).timerId).toBeDefined();
  });

  it('safely destroys and cleans up all listeners and streams', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'dot' });
    compositor.start();
    const removeListener = vi.spyOn(window, 'removeEventListener');

    compositor.destroy();
    expect(screenTrack.removeEventListener).toHaveBeenCalled();
    expect(removeListener).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
    expect(compositor.active).toBe(false);

    // Destroy should be idempotent and safe to call repeatedly
    expect(() => compositor!.destroy()).not.toThrow();
  });

  it('ignores triggerEffect with style "none"', () => {
    compositor = new VideoClickCompositor(screenStream, { style: 'ripple' });
    compositor.start();

    compositor.triggerEffect(10, 10, '#fff', 'none');
    expect(internals(compositor).activeEffects).toHaveLength(0);
  });
});
