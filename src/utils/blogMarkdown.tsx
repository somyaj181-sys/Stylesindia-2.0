import React from 'react';
import { SmartImage } from '../components/SmartImage';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#2C1E18]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Safe, XSS-free React JSX renderer for StylesIndia editorial blog markdown-lite content.
 * Supports ## H2, ### H3, paragraphs, **bold**, bullet lists (- / *), numbered lists (1.),
 * and standalone inline images (![alt text](url)).
 */
export const BlogArticleBody: React.FC<{ content: string }> = ({ content }) => {
  const blocks = content
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6 text-[15px] sm:text-base text-[#3D2E27] leading-[1.82]">
      {blocks.map((block, idx) => {
        // Standalone inline image: ![alt text](url)
        const imgMatch = block.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
        if (imgMatch && isSafeImageSrc(imgMatch[2])) {
          const altText = imgMatch[1].trim() || 'StylesIndia ethnic wear editorial image';
          const src = imgMatch[2].trim();
          return (
            <figure key={idx} className="my-8 bg-[#FBF9F5] border border-[#E6DCCE] overflow-hidden">
              <div className="aspect-[16/9] bg-[#F3ECE1] overflow-hidden">
                <SmartImage src={src} alt={altText} className="w-full h-full object-cover" />
              </div>
              {altText && (
                <figcaption className="px-4 py-2.5 text-xs text-[#6B584C] italic border-t border-[#E6DCCE]/70">
                  {altText}
                </figcaption>
              )}
            </figure>
          );
        }

        // H2 Heading
        if (block.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="font-serif text-3xl sm:text-[34px] font-medium text-[#2C1E18] pt-4 leading-tight border-b border-[#E6DCCE]/60 pb-2"
            >
              {block.slice(3).trim()}
            </h2>
          );
        }

        // H3 Heading
        if (block.startsWith('### ')) {
          return (
            <h3
              key={idx}
              className="font-serif text-2xl font-medium text-[#7A2331] pt-2 leading-snug"
            >
              {block.slice(4).trim()}
            </h3>
          );
        }

        // H1 inside body rendered safely as H2 so the page keeps exactly one main H1
        if (block.startsWith('# ')) {
          return (
            <h2
              key={idx}
              className="font-serif text-3xl sm:text-[34px] font-medium text-[#2C1E18] pt-4 leading-tight"
            >
              {block.slice(2).trim()}
            </h2>
          );
        }

        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);

        // Bullet list
        if (lines.every((l) => /^[-*]\s+/.test(l))) {
          return (
            <ul key={idx} className="space-y-2.5 pl-5 list-disc marker:text-[#B89352]">
              {lines.map((line, li) => (
                <li key={li} className="pl-1">
                  {renderInlineFormatting(line.replace(/^[-*]\s+/, ''))}
                </li>
              ))}
            </ul>
          );
        }

        // Numbered list
        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return (
            <ol key={idx} className="space-y-2.5 pl-5 list-decimal marker:text-[#7A2331] marker:font-medium">
              {lines.map((line, li) => (
                <li key={li} className="pl-1">
                  {renderInlineFormatting(line.replace(/^\d+\.\s+/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        // Mixed block: handle inline image lines mixed with paragraphs gracefully
        if (lines.some((l) => /^!\[[^\]]*\]\([^)\s]+\)$/.test(l))) {
          return (
            <div key={idx} className="space-y-4">
              {lines.map((line, li) => {
                const subImg = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
                if (subImg && isSafeImageSrc(subImg[2])) {
                  const subAlt = subImg[1].trim() || 'StylesIndia fashion editorial';
                  return (
                    <figure key={li} className="my-6 bg-[#FBF9F5] border border-[#E6DCCE] overflow-hidden">
                      <div className="aspect-[16/9] bg-[#F3ECE1] overflow-hidden">
                        <SmartImage src={subImg[2].trim()} alt={subAlt} className="w-full h-full object-cover" />
                      </div>
                      <figcaption className="px-4 py-2 text-xs text-[#6B584C] italic border-t border-[#E6DCCE]/70">
                        {subAlt}
                      </figcaption>
                    </figure>
                  );
                }
                return <p key={li}>{renderInlineFormatting(line)}</p>;
              })}
            </div>
          );
        }

        // First paragraph gets a subtly larger editorial lead treatment
        return (
          <p
            key={idx}
            className={
              idx === 0
                ? 'text-[17px] sm:text-lg text-[#2C1E18] leading-[1.78] font-normal'
                : undefined
            }
          >
            {renderInlineFormatting(block.replace(/\n/g, ' '))}
          </p>
        );
      })}
    </div>
  );
};
