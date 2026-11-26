import { Pipe, PipeTransform } from '@angular/core';

/** Minimal markdown: escapes HTML, then renders **bold**. */
@Pipe({ name: 'md' })
export class MdPipe implements PipeTransform {
  transform(text: string): string {
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return esc.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
}
