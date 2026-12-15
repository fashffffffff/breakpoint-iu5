import { useLayoutEffect, useMemo, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathTexProps {
  tex: string;
  display?: boolean;
  className?: string;
}

const MIN_SCALE = 0.55;

const GATHERED = /^\s*\\begin\{gathered\}([\s\S]*)\\end\{gathered\}\s*$/;

/**
 * A gathered block is one unbreakable piece for KaTeX. Its rows are rendered as
 * separate formulas instead, so each of them can wrap on a narrow screen.
 */
function splitRows(tex: string): string[] {
  const body = GATHERED.exec(tex)?.[1];
  if (body === undefined) return [tex];
  const rows = [''];
  let depth = 0;
  for (const token of body.split(/(\\begin\{\w+\}|\\end\{\w+\}|\\\\)/)) {
    if (token.startsWith('\\begin')) depth += 1;
    if (token.startsWith('\\end')) depth -= 1;
    if (token === '\\\\' && depth === 0) rows.push('');
    else rows[rows.length - 1] += token;
  }
  return rows.filter((row) => row.trim() !== '');
}

/** Shrinks the formula when a piece that cannot wrap is wider than its container. */
function useFitToWidth(html: string) {
  const ref = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    const parent = box?.parentElement;
    if (!box || !parent) return;

    let lastWidth = -1;
    const fit = () => {
      const style = getComputedStyle(parent);
      const available =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (available <= 0 || Math.abs(available - lastWidth) < 0.5) return;
      lastWidth = available;
      box.style.fontSize = '';
      let widest = 0;
      box.querySelectorAll('.katex-html > .base, .katex-html > .tag').forEach((el) => {
        widest = Math.max(widest, el.getBoundingClientRect().width);
      });
      if (widest > available) {
        box.style.fontSize = `${Math.max(MIN_SCALE, (available / widest) * 0.98)}em`;
      }
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    // KaTeX fonts load lazily and change the width
    const refit = () => {
      lastWidth = -1;
      fit();
    };
    document.fonts?.addEventListener('loadingdone', refit);
    return () => {
      document.fonts?.removeEventListener('loadingdone', refit);
      observer.disconnect();
    };
  }, [html]);

  return ref;
}

export function MathTex({ tex, display = false, className = '' }: MathTexProps) {
  const html = useMemo(
    () =>
      (display ? splitRows(tex) : [tex])
        .map((row) =>
          katex.renderToString(row, {
            displayMode: display,
            throwOnError: false,
            strict: false,
          })
        )
        .join(''),
    [tex, display]
  );

  const ref = useFitToWidth(html);
  const combinedClass = className ? `katex-box ${className}` : 'katex-box';

  if (display) {
    return (
      <div
        ref={ref as React.RefObject<HTMLDivElement>}
        className={combinedClass}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      ref={ref as React.RefObject<HTMLSpanElement>}
      className={combinedClass}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
