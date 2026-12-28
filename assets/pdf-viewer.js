/* Render the supplied PDF on this origin, without browser-plugin dependencies. */
import {getDocument, GlobalWorkerOptions} from './vendor/pdfjs-6.5.438/pdf.min.mjs';

const viewer = document.querySelector('.privacy-viewer');
if (viewer) {
  GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs-6.5.438/pdf.worker.min.mjs', import.meta.url).href;
  const viewport = viewer.querySelector('.privacy-canvas-viewport');
  const container = viewer.querySelector('.privacy-pdf-pages');
  const status = viewer.querySelector('.privacy-viewer-status');
  const out = viewer.querySelector('[data-pdf-zoom="out"]');
  const into = viewer.querySelector('[data-pdf-zoom="in"]');
  const fit = viewer.querySelector('[data-pdf-fit]');
  const value = viewer.querySelector('output');
  let pages = [], zoom = 1, revision = 0, queue = Promise.resolve();
  const controls = () => {
    out.disabled = zoom <= 1;
    into.disabled = zoom >= 3;
    fit.disabled = zoom === 1;
    value.value = `${Math.round(zoom * 100)}%`;
    value.textContent = value.value;
  };
  const error = () => {
    viewer.setAttribute('aria-busy', 'false');
    viewer.dataset.pdfState = 'error';
    status.textContent = 'Bitte öffnen Sie das PDF über den Link oben.';
  };
  const render = async (ticket) => {
    if (!pages.length || ticket !== revision) return;
    viewer.setAttribute('aria-busy', 'true');
    const css = getComputedStyle(viewport);
    const available = viewport.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const width = Math.max(180, Math.min(850, available)) * zoom;
    const density = Math.min(devicePixelRatio || 1, 2);
    for (const {page, canvas} of pages) {
      if (ticket !== revision) return;
      const unit = page.getViewport({scale: 1});
      const view = page.getViewport({scale: width / unit.width});
      canvas.width = Math.floor(view.width * density);
      canvas.height = Math.floor(view.height * density);
      canvas.style.width = `${view.width}px`;
      canvas.style.height = `${view.height}px`;
      await page.render({canvasContext: canvas.getContext('2d'), viewport: view,
        transform: density === 1 ? undefined : [density, 0, 0, density, 0, 0]}).promise;
    }
    if (ticket !== revision) return;
    viewer.setAttribute('aria-busy', 'false');
    viewer.dataset.pdfState = 'ready';
    status.textContent = `${pages.length} Seiten`;
    controls();
  };
  const schedule = () => {
    const ticket = ++revision;
    queue = queue.catch(() => {}).then(() => render(ticket)).catch(error);
  };
  out.addEventListener('click', () => {zoom = Math.max(1, zoom - .5); controls(); schedule();});
  into.addEventListener('click', () => {zoom = Math.min(3, zoom + .5); controls(); schedule();});
  fit.addEventListener('click', () => {zoom = 1; controls(); schedule();});
  let lastWidth = 0;
  new ResizeObserver(() => {
    if (Math.abs(viewport.clientWidth - lastWidth) < 1) return;
    lastWidth = viewport.clientWidth;
    schedule();
  }).observe(viewport);
  try {
    const pdf = await getDocument({url: viewer.dataset.pdfSource, isEvalSupported: false, enableXfa: false}).promise;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const section = document.createElement('section');
      section.className = 'privacy-pdf-page';
      section.setAttribute('aria-label', `Seite ${number} von ${pdf.numPages}`);
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      const text = document.createElement('div');
      text.className = 'privacy-pdf-text';
      const content = await page.getTextContent();
      text.textContent = content.items.map(item => item.str).join(' ');
      section.append(canvas, text);
      container.append(section);
      pages.push({page, canvas});
    }
    schedule();
  } catch {error();}
}
