// Shows the alert behind each bar: with the mouse, a finger or the arrow keys.
const night = document.querySelector<HTMLElement>('[data-night]')!;
const peek = night.querySelector<HTMLElement>('[data-peek]')!;
const fields = ['title', 'detail', 'when', 'tool'] as const;
let shown: SVGRectElement | undefined;

const barsOf = (lane: Element) => [...lane.querySelectorAll<SVGRectElement>('[data-strip] rect')];
const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));

function hide() {
  shown?.classList.remove('on');
  shown = undefined;
  peek.hidden = true;
}

/** `x` is where in the window it points to. Without it, the middle of the bar. */
function show(bar: SVGRectElement, x?: number) {
  if (bar !== shown) {
    hide();
    shown = bar;
    bar.classList.add('on');
    for (const field of fields) peek.querySelector(`[data-${field}]`)!.textContent = bar.dataset[field]!;
    peek.dataset.state = bar.dataset.state;
    peek.hidden = false;
  }
  const box = night.getBoundingClientRect();
  const { left, right, top } = bar.getBoundingClientRect();
  const point = (x ?? (left + right) / 2) - box.left;
  const start = clamp(point - peek.offsetWidth / 2, 8, box.width - peek.offsetWidth - 8);
  peek.style.left = `${start}px`;
  peek.style.top = `${top - box.top - peek.offsetHeight - 3}px`;
  peek.style.setProperty('--point', `${clamp(point - start, 14, peek.offsetWidth - 14)}px`);
}

/** Some bars are a few pixels wide, so the closest one is enough. */
function find(event: PointerEvent): [SVGRectElement, number] | undefined {
  const target = event.target as Element;
  const lane = target.closest('[data-lane]');
  if (!lane) return;
  const bars = barsOf(lane);
  if (target.closest('[data-still]')) return [bars.at(-1)!, event.clientX];
  if (!target.closest('[data-strip]')) return;
  const away = (bar: Element) => {
    const { left, right } = bar.getBoundingClientRect();
    return Math.max(left - event.clientX, event.clientX - right, 0);
  };
  const bar = bars.reduce((best, next) => (away(next) < away(best) ? next : best));
  if (away(bar) > (event.pointerType === 'mouse' ? 8 : 24)) return;
  const { left, right } = bar.getBoundingClientRect();
  return [bar, clamp(event.clientX, left, right)];
}

function point(event: PointerEvent) {
  const found = find(event);
  if (found) show(...found);
  else hide();
}
night.addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') point(event); });
night.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') hide(); });
// A tap, and not the start of a scroll.
night.addEventListener('click', (event) => point(event as PointerEvent));
document.addEventListener('click', (event) => { if (!night.contains(event.target as Node)) hide(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hide(); });
addEventListener('resize', hide);

for (const strip of night.querySelectorAll<HTMLElement>('[data-strip]')) {
  const bars = barsOf(strip.parentElement!);
  strip.tabIndex = 0;
  strip.addEventListener('focus', () => { if (strip.matches(':focus-visible')) show(bars[0]!); });
  strip.addEventListener('blur', hide);
  strip.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const now = shown ? bars.indexOf(shown) : -1;
    show(bars[clamp(now + step, 0, bars.length - 1)]!);
  });
}
night.querySelector<HTMLElement>('[data-hint]')!.hidden = false;
