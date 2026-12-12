import { ImageResponse } from "next/og";

// iPhone/iPad home-screen icon: the YearWrapped mark on a full square (iOS
// rounds the corners itself). Same drawing as public/brand/yearwrapped-icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const ICON_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 512 512\" role=\"img\" aria-label=\"YearWrapped\"> <rect width=\"512\" height=\"512\" fill=\"#1e4338\"/> <path d=\"M132 168 Q132 132 168 132 L300 132 L380 212 L380 344 Q380 380 344 380 L168 380 Q132 380 132 344 Z\" fill=\"#faf8f3\"/> <path d=\"M300 132 L300 196 Q300 212 316 212 L380 212 Z\" fill=\"#e8bb76\"/> <path d=\"M226 214 L314 266 L226 318 Z\" fill=\"#1e4338\" stroke=\"#1e4338\" stroke-width=\"20\" stroke-linejoin=\"round\"/> </svg>";

export default function AppleIcon() {
  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString("base64")}`}
        width={180}
        height={180}
        alt=""
      />
    ),
    size
  );
}
