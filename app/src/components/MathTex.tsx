import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTexProps {
  tex: string;
  display?: boolean;
  className?: string;
}

export function MathTex({ tex, display = false, className = '' }: MathTexProps) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      }),
    [tex, display]
  );

  const combinedClass = className ? `katex-box ${className}` : 'katex-box';

  if (display) {
    return (
      <div
        className={combinedClass}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={combinedClass}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
