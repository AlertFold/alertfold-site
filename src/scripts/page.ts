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
    at('icon').textContent = s.ended ? '✅' : '🔴';
    at('duration').hidden = !s.ended;
    at('duration').textContent = `Resolved after ${s.now - START} min`;
    at('who').hidden = !s.mine || s.ended;
    at('who').textContent = '✋ Ana is on it';
    at('quiet').hidden = !s.until || s.ended;
    at('quiet').textContent = `🔕 Silenced by Ana until Dec 27, ${clock(s.until)} UTC`;
    at('keys').hidden = s.ended;
    at('received').textContent = String(s.received);
    at('log').textContent = s.log;
    const button = (name: string) => live.querySelector<HTMLButtonElement>(`[data-do=${name}]`)!;
    button('ack').textContent = s.mine ? '↩️ Release' : "✋ I'm on it";
    button('silence').textContent = s.until ? '🔔 Unsilence' : '🔕 1 hour';
    button('again').disabled = button('end').disabled = s.ended;
  };
  live.addEventListener('click', (event) => {
    const move = (event.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!move) return;
    moves[move]?.();
    show();
  });
}

// The form, without leaving the page. Without scripts it works as any form.
for (const form of document.querySelectorAll<HTMLFormElement>('.notify')) {
  const note = form.querySelector<HTMLElement>('.note')!;
  const button = form.querySelector('button')!;
  const input = form.querySelector<HTMLInputElement>('[type=email]')!;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    let problem: string | undefined = 'It could not be sent. Check your connection and try again.';
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams([...new FormData(form)].map(([name, value]) => [name, String(value)])),
      });
      problem = ((await response.json()) as { problem?: string }).problem;
    } catch {
      // Said below.
    }
    button.disabled = false;
    form.classList.toggle('wrong', Boolean(problem));
    input.setAttribute('aria-invalid', String(Boolean(problem)));
    note.textContent = problem ?? 'Saved. You will get one email when the first version is out.';
    if (problem) input.focus();
    else form.classList.add('done');
  });
}
