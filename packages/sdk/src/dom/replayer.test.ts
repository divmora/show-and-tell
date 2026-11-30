import { describe, it, expect, afterEach } from 'vitest';
import { DomReplayer } from './replayer';
import { generateStandalonePlayerHtml } from './standalone-player';
import { DomRecordingEvent } from '../types';

// A URL that would break out of href="..." if it were interpolated into markup.
const MALICIOUS_BASE = 'https://example.test/page?x="><img id="pwn" src="x"><b id="pwn2">';

const snapshotEvents: DomRecordingEvent[] = [
  {
    type: 'dom_snapshot',
    timestamp: 0,
    data: {
      id: 1,
      type: 'element',
      tagName: 'html',
      children: [
        { id: 2, type: 'element', tagName: 'head', children: [] },
        { id: 3, type: 'element', tagName: 'body', children: [{ id: 4, type: 'text', textContent: 'hello' }] }
      ]
    },
    viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }
  }
];

function withBaseURI(value: string): () => void {
  Object.defineProperty(document, 'baseURI', { configurable: true, get: () => value });
  return () => {
    delete (document as unknown as Record<string, unknown>).baseURI;
  };
}

describe('DomReplayer base URL handling', () => {
  let restore: (() => void) | undefined;
  let replayer: DomReplayer | undefined;

  afterEach(() => {
    replayer?.destroy();
    replayer = undefined;
    restore?.();
    restore = undefined;
    document.body.innerHTML = '';
  });

  function mountReplayer(events: DomRecordingEvent[]): Document {
    const container = document.createElement('div');
    document.body.appendChild(container);
    replayer = new DomReplayer({ container, events });
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).not.toBeNull();
    return iframe.contentDocument as Document;
  }

  it('treats the host base URL as data in the initial iframe skeleton', () => {
    restore = withBaseURI(MALICIOUS_BASE);
    const doc = mountReplayer([]);

    expect(doc.getElementById('pwn')).toBeNull();
    expect(doc.getElementById('pwn2')).toBeNull();
    const bases = doc.head.querySelectorAll('base');
    expect(bases.length).toBe(1);
    expect(bases[0].getAttribute('href')).toBe(MALICIOUS_BASE);
  });

  it('treats the host base URL as data after rebuilding the snapshot', () => {
    restore = withBaseURI(MALICIOUS_BASE);
    const doc = mountReplayer(snapshotEvents);

    expect(doc.body.textContent).toContain('hello');
    expect(doc.getElementById('pwn')).toBeNull();
    expect(doc.getElementById('pwn2')).toBeNull();
    const base = doc.head.querySelector('base');
    expect(base?.getAttribute('href')).toBe(MALICIOUS_BASE);
  });
});

describe('generateStandalonePlayerHtml escaping', () => {
  const payload = '</title></span><script>window.__pwned = 1</script>';

  function render(overrides: Partial<Parameters<typeof generateStandalonePlayerHtml>[0]>): Document {
    const html = generateStandalonePlayerHtml({
      events: snapshotEvents,
      durationSeconds: 5,
      sessionId: 'sat_test',
      ...overrides
    });
    return new DOMParser().parseFromString(html, 'text/html');
  }

  function inlineScriptsContaining(doc: Document, needle: string): number {
    return Array.from(doc.querySelectorAll('script')).filter(s => (s.textContent || '').includes(needle)).length;
  }

  it('escapes the title', () => {
    const doc = render({ title: payload });
    expect(doc.title).toBe(payload);
    expect(inlineScriptsContaining(doc, 'window.__pwned')).toBe(0);
  });

  it('escapes the session id', () => {
    const doc = render({ sessionId: payload });
    expect(doc.body.textContent).toContain(`Session: ${payload}`);
    expect(doc.title).toContain(payload);
    expect(inlineScriptsContaining(doc, 'window.__pwned')).toBe(0);
  });

  it('keeps the camera data URI inside its script literal', () => {
    const doc = render({ cameraDataUri: `data:video/webm;base64,AAAA${payload}` });
    const scripts = doc.querySelectorAll('script');
    // The player emits exactly one inline script; a breakout would add another.
    expect(scripts.length).toBe(1);
    expect(scripts[0].textContent).toContain('\\u003c/script\\u003e');
  });
});
