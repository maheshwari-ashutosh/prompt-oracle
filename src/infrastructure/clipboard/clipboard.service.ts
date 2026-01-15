import clipboardy from 'clipboardy';

export interface ClipboardService {
  copy(text: string): Promise<void>;
}

export class DefaultClipboardService implements ClipboardService {
  async copy(text: string): Promise<void> {
    await clipboardy.write(text);
  }
}
