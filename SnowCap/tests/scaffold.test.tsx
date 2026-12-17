import { describe, expect, it } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Snowfall, useSnowfall } from '../src';

describe('Phase 1 scaffold', () => {
  it('is SSR safe', () => {
    function SsrApp() {
      const ctrl = useSnowfall();
      expect(typeof ctrl.pause).toBe('function');
      expect(typeof ctrl.resume).toBe('function');
      expect(typeof ctrl.clear).toBe('function');
      return <Snowfall />;
    }
    const html = renderToString(<SsrApp />);
    expect(html).toBe('');
  });

  it('mounts and unmounts cleanly removing overlay nodes', () => {
    const { unmount } = render(<Snowfall zIndex={4321} />);
    const root = document.querySelector('[data-react-snowcap-root]');
    expect(root).not.toBeNull();
    expect(root?.getAttribute('aria-hidden')).toBe('true');
    expect((root as HTMLElement).style.pointerEvents).toBe('none');
    expect((root as HTMLElement).style.zIndex).toBe('4321');
    unmount();
    expect(document.querySelector('[data-react-snowcap-root]')).toBeNull();
    cleanup();
  });
});
