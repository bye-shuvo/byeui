import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { Snowfall, useSnowfall } from '../src';

describe('lifecycle, StrictMode, reduced-motion, visibility, and useSnowfall', () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('cleans up completely under React StrictMode and unmount', () => {
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const removeWindowListener = vi.spyOn(window, 'removeEventListener');
    const removeDocListener = vi.spyOn(document, 'removeEventListener');

    const { unmount } = render(
      <StrictMode>
        <Snowfall />
      </StrictMode>
    );

    expect(document.querySelectorAll('[data-react-snowcap-root]')).toHaveLength(
      1
    );
    expect(
      document.querySelectorAll('[data-react-snowcap-caps="document"]')
    ).toHaveLength(1);

    unmount();

    expect(document.querySelectorAll('[data-react-snowcap-root]')).toHaveLength(
      0
    );
    expect(document.querySelectorAll('[data-react-snowcap-caps]')).toHaveLength(
      0
    );
    expect(cancelSpy).toHaveBeenCalled();
    expect(removeWindowListener).toHaveBeenCalled();
    expect(removeDocListener).toHaveBeenCalled();
  });

  it('renders nothing when prefers-reduced-motion: reduce is active and reacts to changes', () => {
    let listener: ((e: MediaQueryListEvent) => void) | null = null;
    const mockMql = {
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: vi.fn((_ev: string, cb: (e: MediaQueryListEvent) => void) => {
        listener = cb;
      }),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    };
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue(mockMql),
    });

    try {
      render(<Snowfall />);
      expect(document.querySelector('[data-react-snowcap-root]')).toBeNull();

      // Toggle reduced motion off dynamically
      act(() => {
        listener?.({ matches: false } as MediaQueryListEvent);
      });
      expect(document.querySelector('[data-react-snowcap-root]')).not.toBeNull();

      // Toggle reduced motion back on
      act(() => {
        listener?.({ matches: true } as MediaQueryListEvent);
      });
      expect(document.querySelector('[data-react-snowcap-root]')).toBeNull();
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('pauses when tab is hidden and resumes when visible', () => {
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');

    render(<Snowfall />);
    const callsBeforeHide = rafSpy.mock.calls.length;

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cancelSpy).toHaveBeenCalled();

    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(rafSpy.mock.calls.length).toBeGreaterThan(callsBeforeHide);
  });

  it('useSnowfall pause/resume/clear work without a Provider', () => {
    let ctrl: ReturnType<typeof useSnowfall> | null = null;
    function Controls() {
      ctrl = useSnowfall();
      const [show, setShow] = useState(true);
      return show ? (
        <>
          <Snowfall />
          <button type="button" onClick={() => setShow(false)}>
            hide
          </button>
        </>
      ) : null;
    }

    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame');
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');

    render(<Controls />);
    expect(ctrl).not.toBeNull();

    act(() => {
      ctrl!.pause();
    });
    expect(cancelSpy).toHaveBeenCalled();

    const rafBeforeResume = rafSpy.mock.calls.length;
    act(() => {
      ctrl!.resume();
    });
    expect(rafSpy.mock.calls.length).toBeGreaterThan(rafBeforeResume);

    act(() => {
      ctrl!.clear();
    });
  });
});
