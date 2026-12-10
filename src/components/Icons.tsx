const svg = (d: string, size = 16) => (
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" focusable="false">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
type P = { size?: number };
export const ArrowLeft = ({ size }: P) => svg("M10 3 5 8l5 5", size);
export const ArrowRight = ({ size }: P) => svg("m6 3 5 5-5 5", size);
export const Check = ({ size }: P) => svg("m3 8.5 3.2 3L13 4.5", size);
export const Menu = ({ size }: P) => svg("M2.5 4.5h11M2.5 8h11M2.5 11.5h11", size);
export const Close = ({ size }: P) => svg("m4 4 8 8M12 4l-8 8", size);
export const Download = ({ size }: P) => svg("M8 2.5v8M4.8 7.4 8 10.5l3.2-3.1M2.5 13.5h11", size);
export const Plus = ({ size }: P) => svg("M8 3v10M3 8h10", size);
export const Printer = ({ size }: P) => svg("M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z", size);
export const Bell = ({ size }: P) => svg("M3.5 11.5h9l-1-1.6V7a3.5 3.5 0 0 0-7 0v2.9zM6.5 13.5a1.5 1.5 0 0 0 3 0", size);
