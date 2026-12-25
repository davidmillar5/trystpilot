import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: 38,
          overflow: "hidden",
        }}
      >
        <svg width="180" height="180" viewBox="0 0 256 256">
          <defs>
            <linearGradient id="purple" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#79008d" />
              <stop offset="1" stopColor="#4b176c" />
            </linearGradient>
          </defs>
          <g transform="translate(0 8)">
            <path d="M128 235C101 210 15 151 15 78 15 29 51 5 91 5c16 0 29 7 37 21 8-14 21-21 37-21 40 0 76 24 76 73 0 73-86 132-113 157z" fill="url(#purple)" />
            <path d="M128 207C99 181 38 137 35 91c-2-30 19-53 48-53 19 0 34 10 45 25 11-15 26-25 45-25 29 0 50 23 48 53-3 46-64 90-93 116z" fill="#fff" />
            <circle cx="99" cy="91" r="17" fill="url(#purple)" />
            <circle cx="157" cy="86" r="18" fill="url(#purple)" />
            <path d="M67 166c2-27 14-43 32-43s31 16 33 43c-10 11-21 21-33 31-12-10-23-20-32-31z" fill="url(#purple)" />
            <path d="M125 159c2-30 14-48 32-48s31 18 33 48c-10 12-21 22-33 32-12-10-23-20-32-32z" fill="url(#purple)" />
          </g>
        </svg>
      </div>
    ),
    { ...size }
  );
}
