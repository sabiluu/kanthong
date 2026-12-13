import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#15803D",
          borderRadius: 112,
        }}
      >
        <div
          style={{
            width: 340,
            height: 248,
            background: "#FFFFFF",
            borderRadius: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 36px",
          }}
        >
          <div
            style={{
              fontSize: 132,
              fontWeight: 800,
              color: "#15803D",
              lineHeight: 1,
            }}
          >
            K
          </div>
          <div
            style={{
              width: 112,
              height: 76,
              borderRadius: 24,
              background: "#15803D",
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              paddingLeft: 20,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 999,
                background: "#F59E0B",
              }}
            />
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
