import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring } from "remotion";
import type { SceneTheme } from "../theme";

/** Tabloid-headline treatment used for the humorous "Personal Year Award" reveal. */
export const NewspaperReveal: React.FC<{ title?: string; caption?: string; theme: SceneTheme }> = ({
  title,
  caption,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const wipe = spring({ frame, fps, config: { damping: 18 } });

  return (
    <AbsoluteFill style={{ background: theme.paper, alignItems: "center", justifyContent: "center" }}>
      <AbsoluteFill
        style={{ background: theme.ink, transform: `scaleY(${1 - wipe})`, transformOrigin: "top" }}
      />
      <div
        style={{
          padding: "0 48px",
          textAlign: "center",
          opacity: wipe,
          transform: `translateY(${(1 - wipe) * 20}px)`,
        }}
      >
        <div
          style={{
            fontFamily: "monospace",
            letterSpacing: "0.3em",
            textTransform: "uppercase",
            fontSize: 16,
            color: "#111",
            marginBottom: 12,
          }}
        >
          Breaking: Personal Year Award
        </div>
        <div style={{ fontFamily: theme.displayFont, fontWeight: 800, fontSize: 64, color: "#111", lineHeight: 1.05 }}>
          {title}
        </div>
        {caption ? (
          <div style={{ marginTop: 18, fontSize: 22, color: "#333", fontStyle: "italic" }}>{caption}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
