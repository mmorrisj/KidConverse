import { useMemo, useEffect, useRef } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { extractMath } from '@/lib/math';
import 'katex/dist/katex.min.css';
// @ts-ignore
import katex from 'katex';

interface RichMessageRendererProps {
  content: string;
  className?: string;
}

export function RichMessageRenderer({ content, className = "" }: RichMessageRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  const processedContent = useMemo(() => {
    // Formulas become placeholders here and are drawn after render.
    const { text: processedText, display: displayMathMatches, inline: inlineMathMatches } = extractMath(content);

    // Configure marked for safe HTML rendering
    marked.setOptions({
      breaks: true,
      gfm: true,
    });

    // Convert markdown to HTML
    let htmlContent = marked(processedText) as string;
    
    // Sanitize HTML for security
    htmlContent = DOMPurify.sanitize(htmlContent, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'em', 'b', 'i', 'u', 'code', 'pre',
        'ol', 'ul', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'span', 'div', 'table', 'tr', 'td', 'th', 'thead', 'tbody',
        'blockquote', 'a', 'sup', 'sub'
      ],
      ALLOWED_ATTR: [
        'class', 'style', 'data-math-id', 'href', 'target', 'rel'
      ]
    });

    return {
      htmlContent,
      displayMathMatches,
      inlineMathMatches
    };
  }, [content]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    // Render display math
    processedContent.displayMathMatches.forEach(({ latex, id }) => {
      const mathElement = element.querySelector(`[data-math-id="${id}"]`) as HTMLElement;
      if (mathElement) {
        try {
          katex.render(latex, mathElement, {
            displayMode: true,
            throwOnError: false,
            errorColor: '#cc0000',
            strict: false
          });
        } catch (error) {
          mathElement.innerHTML = `<code style="color: red;">Error rendering math: ${latex}</code>`;
        }
      }
    });

    // Render inline math
    processedContent.inlineMathMatches.forEach(({ latex, id }) => {
      const mathElement = element.querySelector(`[data-math-id="${id}"]`) as HTMLElement;
      if (mathElement) {
        try {
          katex.render(latex, mathElement, {
            displayMode: false,
            throwOnError: false,
            errorColor: '#cc0000',
            strict: false,
            // Inline fractions are drawn too small for children to read; use the full-size ones.
            macros: { '\\frac': '\\dfrac' }
          });
        } catch (error) {
          mathElement.innerHTML = `<code style="color: red;">Error: ${latex}</code>`;
        }
      }
    });
  }, [processedContent]);

  return (
    <div 
      ref={containerRef}
      className={`rich-message-content ${className}`}
      dangerouslySetInnerHTML={{ __html: processedContent.htmlContent }}
    />
  );
}