/** Biểu tượng SVG nhỏ cho HUD (thay emoji: nét đều, đổi màu theo currentColor). */
type P = { size?: number; className?: string };
const base = (size = 16) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true });

export const IconCoin = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".18" /><rect x="9.5" y="9.5" width="5" height="5" rx=".6" /></svg>
);
export const IconBowl = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M3 11h18a9 9 0 0 1-18 0Z" fill="currentColor" fillOpacity=".18" /><path d="M8 7c1-1.2 2.4-1.2 3.4 0M12.6 6c1-1.2 2.4-1.2 3.4 0" /></svg>
);
export const IconStar = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" fill="currentColor" fillOpacity=".18" /></svg>
);
export const IconScroll = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7" /><path d="M6 4a2 2 0 0 0-2 2v1h4V6a2 2 0 0 0-2-2ZM8 7v11a2 2 0 0 1-2 2" /><path d="M11 9h5M11 13h5" /></svg>
);
export const IconTarget = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" fill="currentColor" /></svg>
);
export const IconChevron = ({ size, className, up }: P & { up?: boolean }) => (
  <svg {...base(size)} className={className}><path d={up ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} /></svg>
);
export const IconClose = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconKeyboard = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg>
);
export const IconLock = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);
export const IconLeaf = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14Z" fill="currentColor" fillOpacity=".18" /><path d="M5 19 14 10" /></svg>
);
export const IconGift = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><rect x="4" y="10" width="16" height="10" rx="1" /><path d="M3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s5 1 5 1Zm0 0c1.5-3 5-3 5-1s-5 1-5 1Z" /></svg>
);
export const IconFeather = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M20 4C11 4 6 9 6 18l-2 2" /><path d="M6 18c6 0 10-3 12-8h-6l7-3" /></svg>
);
export const IconChat = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><path d="M4 5h16v11H9l-5 4Z" fill="currentColor" fillOpacity=".15" /></svg>
);
export const IconMic = ({ size, className }: P) => (
  <svg {...base(size)} className={className}><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" fillOpacity=".25" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></svg>
);
