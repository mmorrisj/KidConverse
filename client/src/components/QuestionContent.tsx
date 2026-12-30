import { useMemo } from "react";
import { RichMessageRenderer } from "./RichMessageRenderer";

// Escaped so Markdown shows a literal run of underscores: unescaped, `__…__`
// turns into bold and a line of underscores alone becomes a horizontal rule.
const BLANK_LINE = "\\_".repeat(8);

interface QuestionContentProps {
  content: string;
  className?: string;
}

/**
 * Assessment text written by the AI — question stems, answer options and
 * explanations — rendered with the same Markdown/math renderer the chat uses.
 * The one difference from chat text: a fill-in-the-blank stem marks its gap
 * as `__blank__`, which must stay visible as a blank line for the student.
 */
export function QuestionContent({ content, className = "" }: QuestionContentProps) {
  const text = useMemo(() => content.replaceAll("__blank__", BLANK_LINE), [content]);
  return <RichMessageRenderer content={text} className={className} />;
}
