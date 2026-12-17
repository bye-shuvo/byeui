import { useCallback } from 'react';
import type { SnowfallController } from './types';

export interface EngineInstance {
  setPaused: (paused: boolean) => void;
  clear: () => void;
}

const instances = new Set<EngineInstance>();
let globalPaused = false;

export function registerEngine(instance: EngineInstance): () => void {
  instances.add(instance);
  if (globalPaused) {
    instance.setPaused(true);
  }
  return () => {
    instances.delete(instance);
  };
}

export function isGloballyPaused(): boolean {
  return globalPaused;
}

export function pauseSnowfall(): void {
  globalPaused = true;
  for (const instance of instances) {
    instance.setPaused(true);
  }
}

export function resumeSnowfall(): void {
  globalPaused = false;
  for (const instance of instances) {
    instance.setPaused(false);
  }
}

export function clearSnowfall(): void {
  for (const instance of instances) {
    instance.clear();
  }
}

/**
 * Control any active <Snowfall /> overlay without requiring a context provider.
 */
export function useSnowfall(): SnowfallController {
  const pause = useCallback(() => {
    pauseSnowfall();
  }, []);

  const resume = useCallback(() => {
    resumeSnowfall();
  }, []);

  const clear = useCallback(() => {
    clearSnowfall();
  }, []);

  return { pause, resume, clear };
}
