import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTexProps {
  tex: string;
  displayMode?: boolean;
  className?: string;
}

export const MathTex: React.FC<MathTexProps> = React.memo(
  ({ tex, displayMode = false, className = '' }) => {
    const html = useMemo(() => {
      try {
        return katex.renderToString(tex, {
          displayMode,
          throwOnError: false,
          strict: false,
          trust: false,
        });
      } catch {
        return tex;
      }
    }, [tex, displayMode]);

    return (
      <span
        className={className}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
);

MathTex.displayName = 'MathTex';
