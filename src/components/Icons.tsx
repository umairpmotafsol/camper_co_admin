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
export const Grid = ({ size }: P) => svg("M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z", size);
export const Clipboard = ({ size }: P) => svg("M5.5 2.5h5v2h-5zM5.5 3.5H3.5v10h9v-10h-2M5.5 7.5h5M5.5 10.5h3", size);
export const Sparkle = ({ size }: P) => svg("M8 1.8l1.5 4.2 4.2 1.5-4.2 1.5L8 13.2 6.5 9 2.3 7.5 6.5 6z", size);
export const SearchIcon = ({ size }: P) => svg("M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM10.6 10.6 14 14", size);
