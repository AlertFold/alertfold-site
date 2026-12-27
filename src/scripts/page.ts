import { routes } from '../data/channels';
import './night';

// The sheet folds once by itself. After that, it is in the visitor's hands.
const sheet = document.querySelector<HTMLElement>('#sheet');
const slider = document.querySelector<HTMLInputElement>('#fold');
if (sheet && slider) {
  const fold = (value: number) => {
    sheet.style.setProperty('--f', String(value));
    slider.style.setProperty('--f', String(value));
  };
  let frame = 0;
  slider.addEventListener('input', () => {
    cancelAnimationFrame(frame);
    fold(slider.valueAsNumber / 100);
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fold(1);
  } else {
    slider.value = '0';
    fold(0);
    const WAIT = 1100;
    const TIME = 2600;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, Math.max(0, (now - start - WAIT) / TIME));
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      fold(eased);
      slider.value = String(eased * 100);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
}

// The message, with what Alertfold really does to it.
const live = document.querySelector<HTMLElement>('#live');
if (live) {
  const at = (name: string) => live.querySelector<HTMLElement>(`[data-${name}]`)!;
  const START = 2 * 60 + 14;
  const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const fresh = () => ({ now: START, received: 1, mine: false, until: 0, ended: false, log: '02:14, the shop stops answering. One message, with sound.' });
  let s = fresh();

  const moves: Record<string, () => void> = {
    ack() {
      s.mine = !s.mine;
      s.log = s.mine ? 'Everybody in the chat sees that Ana is on it, and so does the page.' : 'Nobody is on it now.';
    },
    silence() {
      s.until = s.until ? 0 : s.now + 60;
      s.log = s.until ? 'Silenced. If it gets worse, it will tell you anyway.' : 'Not silenced any more.';
    },
    again() {
      s.now += 3;
      s.received += 1;
      if (s.until && s.now >= s.until) s.until = 0;
      s.log = `${clock(s.now)}, it fails again. It is counted, and nothing new reaches your phone.`;
    },
    end() {
      s.now += 2;
      s.received += 1;
      s.ended = true;
      s.log = `${clock(s.now)}, the shop is back. The same message changes, without a sound.`;
    },
    reset() {
      s = fresh();
    },
  };

  const show = () => {
    at('phone').classList.toggle('ended', s.ended);
    [...at('folds').children].forEach((fold, i) => fold.classList.toggle('in', i < s.received - 1));
    at('duration').hidden = !s.ended;
    at('duration').textContent = `Resolved after ${s.now - START} min`;
    at('who').hidden = !s.mine || s.ended;
    at('who').textContent = 'Ana is on it';
    at('quiet').hidden = !s.until || s.ended;
    at('quiet').textContent = `Silenced by Ana until Dec 27, ${clock(s.until)} UTC`;
    at('keys').hidden = s.ended;
    at('received').textContent = String(s.received);
    at('log').textContent = s.log;
    const button = (name: string) => live.querySelector<HTMLButtonElement>(`[data-do=${name}]`)!;
    button('ack').querySelector('span')!.textContent = s.mine ? 'Release' : "I'm on it";
    button('silence').querySelector('span')!.textContent = s.until ? 'Unsilence' : '1 hour';
    button('silence').classList.toggle('on', s.until > 0);
    button('again').disabled = button('end').disabled = s.ended;
  };
  live.addEventListener('click', (event) => {
    const move = (event.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!move) return;
    moves[move]?.();
    show();
  });
}

// What goes where, and how to write it.
const board = document.querySelector<HTMLElement>('#routes');
if (board) {
  const boxes = [...board.querySelectorAll<HTMLInputElement>('[data-channel]')];
  const write = () => {
    const choice: Record<string, string[]> = {};
    for (const box of boxes) {
      const natures = (choice[box.dataset.channel!] ??= []);
      if (box.checked) natures.push(box.value);
    }
    board.querySelector('[data-routes]')!.textContent = routes(choice, boxes.length / Object.keys(choice).length);
  };
  board.addEventListener('change', write);
  write();
}
