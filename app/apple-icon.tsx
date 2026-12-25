import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff", borderRadius: 38, overflow: "hidden" }}>
        <img
          src="https://www.trystpilot.co.uk/trystpilot-icon-updated.png"
          width="180"
          height="180"
          style={{ objectFit: "contain", transform: "translate(2px, 9px)" }}
        />
      </div>
    ),
    { ...size }
  );
}
