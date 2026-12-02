// Lucide-style line icons (the icon family the Astryx Neutral theme uses).
const paths = {
  assets: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
  projects: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  export: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  studio: <path d="M3 9l2-5h14l2 5M3 9h18v11H3zM9 20v-6h6v6" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  logout: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
  edit: <path d="m16 3 5 5M4 20l4-1L21 6a2.8 2.8 0 0 0-4-4L4 15z" />,
  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />,
  check: <path d="m5 12 5 5L20 7" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronsUpDown: <path d="m8 9 4-4 4 4m-8 6 4 4 4-4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  swap: <path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" />,
  fillRow: <path d="M12 3v7m-4-3 4-4 4 4M12 21v-7m-4 3 4 4 4-4" />,
  text: <path d="M5 6V4h14v2M12 4v16M9 20h6" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
} as const;

const filled = {
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  grip: <><circle cx="9" cy="5" r="1.4" /><circle cx="15" cy="5" r="1.4" /><circle cx="9" cy="12" r="1.4" /><circle cx="15" cy="12" r="1.4" /><circle cx="9" cy="19" r="1.4" /><circle cx="15" cy="19" r="1.4" /></>,
} as const;

export type IconName = keyof typeof paths | keyof typeof filled;

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  const fill = name in filled;
  return (
    <svg className={`ax-icon${fill ? ' ax-icon--fill' : ''} ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {fill ? filled[name as keyof typeof filled] : paths[name as keyof typeof paths]}
    </svg>
  );
}
