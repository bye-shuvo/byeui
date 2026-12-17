export interface SnowfallProps {
  /** Enable or disable snowfall simulation and rendering. Default: true. */
  enabled?: boolean;
  /** Snowfall intensity from 0 to 1 (up to 300 flakes). Default: 0.5. */
  intensity?: number;
  /** Horizontal wind velocity in px/s. Default: 0. */
  wind?: number;
  /** Maximum snow cap thickness in px. Default: 18. */
  maxDepth?: number;
  /** Render hanging snow drips on accumulated caps. Default: true. */
  drips?: boolean;
  /** CSS selector matching elements that collect snow. */
  selector?: string;
  /** Automatically detect UI boxes with visible background, border, or shadow. Default: true. */
  autoDetect?: boolean;
  /** CSS z-index applied to snowfall overlay layers. Default: 9999. */
  zIndex?: number;
}

export interface SnowfallController {
  pause: () => void;
  resume: () => void;
  clear: () => void;
}
