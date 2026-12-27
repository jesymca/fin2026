import { Fragment } from 'react';
import type { CardMessageSegment, CardStyle } from '@/lib/types';

interface CardMessageTextProps {
  message?: string;
  segments?: CardMessageSegment[];
  style?: CardStyle;
}

export function CardMessageText({
  message,
  segments,
  style = 'classic',
}: CardMessageTextProps) {
  const isSnow = style === 'snow';

  if (!segments || segments.length === 0) {
    return <>{message ?? ''}</>;
  }

  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === 'moderation-notice') {
          return (
            <span
              key={`seg-${index}`}
              className={`font-sans inline rounded-md border px-1.5 py-0.5 text-[0.82em] font-semibold not-italic ${
                isSnow
                  ? 'border-red-400/70 bg-red-50 text-red-700'
                  : 'border-red-400/55 bg-red-950/75 text-red-300'
              }`}
            >
              {segment.text}
            </span>
          );
        }

        if (segment.type === 'moderation-wish') {
          const prevWasNotice = segments[index - 1]?.type === 'moderation-notice';
          return (
            <Fragment key={`seg-${index}`}>
              {prevWasNotice ? ' ' : null}
              <span
                className={`font-semibold ${
                  isSnow ? 'text-amber-800' : 'text-amber-200'
                }`}
              >
                {segment.text}
              </span>
            </Fragment>
          );
        }

        return <Fragment key={`seg-${index}`}>{segment.text}</Fragment>;
      })}
    </>
  );
}
