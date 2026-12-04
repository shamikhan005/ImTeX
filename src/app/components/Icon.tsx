import type { ReactNode } from "react";

const shapes: Record<string, ReactNode> = {
  upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/></>,
  code: <><path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/></>,
  copy: <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  external: <path d="M6 18 18 6M7 6h11v11"/>,
  play: <><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/></>,
  scan: <><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M5 12h14"/></>,
  sliders: <><path d="M4 8h6m4 0h6M4 16h10m4 0h2"/><circle cx="12" cy="8" r="2"/><circle cx="16" cy="16" r="2"/></>,
  down: <path d="m6 9 6 6 6-6"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  github: <path fill="currentColor" stroke="none" d="M12 1.2a10.8 10.8 0 0 0-3.42 21.05c.54.1.74-.24.74-.52v-2.02c-3.02.65-3.66-1.28-3.66-1.28-.49-1.25-1.2-1.58-1.2-1.58-.99-.68.08-.67.08-.67 1.09.07 1.66 1.12 1.66 1.12.97 1.66 2.54 1.18 3.16.9.1-.7.38-1.18.69-1.45-2.4-.27-4.93-1.2-4.93-5.35 0-1.18.42-2.15 1.12-2.91-.11-.27-.48-1.38.11-2.87 0 0 .91-.3 2.97 1.1a10.3 10.3 0 0 1 5.4 0c2.06-1.4 2.97-1.1 2.97-1.1.59 1.49.22 2.6.1 2.87.7.76 1.12 1.73 1.12 2.91 0 4.16-2.53 5.07-4.95 5.34.39.34.74 1 .74 2.01v2.98c0 .29.2.63.75.52A10.8 10.8 0 0 0 12 1.2Z"/>,
};

export function Icon({ name, size = 18 }: { name: keyof typeof shapes; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}

export function Brand() {
  return <a className="brand" href="#top" aria-label="ImTeX home">ImTeX</a>;
}
