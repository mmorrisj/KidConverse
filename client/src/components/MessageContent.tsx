import { useMemo } from "react";
import { splitMessageContent } from "@shared/visuals";
import { RichMessageRenderer } from "./RichMessageRenderer";
import { VisualBlock, VisualInvalid, VisualPending } from "./visuals/VisualBlock";

interface MessageContentProps {
  content: string;
  className?: string;
  /** True while the reply is still arriving; adds the typing cursor. */
  streaming?: boolean;
}

// A tutor reply: rich text with validated pictures drawn in place. Text goes
// through the existing renderer untouched; a picture block that is still
// arriving or failed validation never reaches the page as raw JSON.
export function MessageContent({ content, className = "", streaming = false }: MessageContentProps) {
  const segments = useMemo(() => splitMessageContent(content, { streaming }), [content, streaming]);
  const last = segments.length - 1;

  if (segments.length === 0) {
    return <RichMessageRenderer content={streaming ? "|" : ""} className={className} />;
  }

  return (
    <>
      {segments.map((segment, i) => {
        switch (segment.kind) {
          case "text":
            return (
              <RichMessageRenderer
                key={i}
                content={streaming && i === last ? `${segment.text}|` : segment.text}
                className={className}
              />
            );
          case "visual":
            return <VisualBlock key={i} spec={segment.spec} />;
          case "visual-pending":
            return <VisualPending key={i} />;
          case "visual-invalid":
            console.warn("Invalid visual spec", segment.raw);
            return <VisualInvalid key={i} />;
        }
      })}
    </>
  );
}
