import '@testing-library/jest-dom';

console.log('VITEST SETUP LOADED');
console.log('typeof document:', typeof document);
console.log('typeof window:', typeof window);

// Set up jsdom document before tests run
if (typeof document === 'undefined') {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  const w = dom.window as unknown as Record<string, unknown>;
  // @ts-ignore
  global.window = dom.window;
  // @ts-ignore
  global.document = dom.window.document;
  // @ts-ignore
  global.navigator = dom.window.navigator;
  // @ts-ignore
  global.HTMLElement = dom.window.HTMLElement;
  // @ts-ignore
  global.HTMLDivElement = dom.window.HTMLDivElement;
  // @ts-ignore
  global.HTMLButtonElement = dom.window.HTMLButtonElement;
  // @ts-ignore
  global.HTMLInputElement = dom.window.HTMLInputElement;
  // @ts-ignore
  global.HTMLSelectElement = dom.window.HTMLSelectElement;
  // @ts-ignore
  global.HTMLTextAreaElement = dom.window.HTMLTextAreaElement;
  // @ts-ignore
  global.Event = dom.window.Event;
  // @ts-ignore
  global.MouseEvent = dom.window.MouseEvent;
  // @ts-ignore
  global.KeyboardEvent = dom.window.KeyboardEvent;
  // @ts-ignore
  global.requestAnimationFrame = (cb: any) => setTimeout(cb, 16);
  // @ts-ignore
  global.cancelAnimationFrame = (id: any) => clearTimeout(id);
}

console.log('AFTER SETUP, typeof document:', typeof document);
console.log('document.body:', typeof document !== 'undefined' ? document.body : 'N/A');
