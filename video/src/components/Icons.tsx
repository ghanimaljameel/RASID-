import { colors } from "../theme";

const S = { fill: "none", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Icon: React.FC<{ name: "paper" | "alert" | "chart" | "mic" | "wifiOff" | "camera" | "check"; size?: number; color?: string }> = ({
  name,
  size = 80,
  color = colors.gold,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...S}>
    {name === "paper" && (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5M9 13h6M9 17h4" />
      </>
    )}
    {name === "alert" && (
      <>
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
        <path d="M12 9v4M12 17h.01" />
      </>
    )}
    {name === "chart" && <path d="M3 3v18h18M7 9l4 4 3-3 5 6" />}
    {name === "mic" && (
      <>
        <rect x="9" y="2" width="6" height="12" rx="3" />
        <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
      </>
    )}
    {name === "wifiOff" && <path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.7M22 8.8A15 15 0 0 0 10.7 5M12 20h.01" />}
    {name === "camera" && (
      <>
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </>
    )}
    {name === "check" && <path d="M20 6 9 17l-5-5" />}
  </svg>
);
