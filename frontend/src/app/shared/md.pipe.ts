import { Pipe, PipeTransform } from '@angular/core';
import { marked, Renderer } from 'marked';

// Configure once: GFM + line breaks + safe renderer
const renderer = new Renderer();

// Open links in a new tab
renderer.link = ({ href, title, tokens }) => {
  const text = tokens.map((t: any) => t.raw ?? t.text ?? '').join('');
  const t = title ? ` title="${title}"` : '';
  return `<a href="${href}" target="_blank" rel="noopener noreferrer"${t}>${text}</a>`;
};

marked.setOptions({ gfm: true, breaks: true, renderer });

const TOOL_CALL_PATTERN = /<tool_call>[\s\S]*?<\/tool_call>/g;
const FUNC_TAG_PATTERN  = /<function=[^>]+>/g;

/** Full GFM markdown pipe — renders tables, bold, code, lists, links, headings. */
@Pipe({ name: 'md' })
export class MdPipe implements PipeTransform {
  transform(text: string | null | undefined): string {
    if (!text) return '';
    // Strip any <tool_call> XML that leaked from the model (Qwen compat issue)
    let clean = text
      .replace(TOOL_CALL_PATTERN, '')
      .replace(FUNC_TAG_PATTERN, '')
      .trim();
    if (!clean) return '';
    try {
      const result = marked.parse(clean);
      return typeof result === 'string' ? result : clean;
    } catch {
      return clean;
    }
  }
}
