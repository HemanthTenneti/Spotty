import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);
export { gsap };

type Entrance = { by: 'lines' | 'words' | 'chars'; mask?: boolean; from: gsap.TweenVars };
const r = gsap.utils.random;

/** Each era's headline arrives in its own way, then stays put. */
const ENTRANCE: Record<string, Entrance> = {
  first: { by: 'lines', mask: true, from: { yPercent: 110, duration: 1.2, stagger: 0.1, ease: 'expo.out' } },
  signal: { by: 'chars', from: { opacity: 0, z: -400, transformPerspective: 500, duration: 0.9, stagger: 0.02, ease: 'power3.out' } },
  silence: { by: 'chars', from: { opacity: 0, x: (i, _t, all) => (i - all.length / 2) * 70, duration: 2.2, ease: 'power2.out' } },
  return: { by: 'words', mask: true, from: { yPercent: 115, duration: 0.9, stagger: 0.08, ease: 'back.out(1.5)' } },
  loop: { by: 'chars', from: { opacity: 0, rotation: -360, scale: 0.3, duration: 1, stagger: 0.03, ease: 'power3.out' } },
  shuffle: { by: 'chars', from: { opacity: 0, x: () => r(-260, 260), y: () => r(-200, 200), rotation: () => r(-120, 120), duration: 1.2, stagger: { each: 0.016, from: 'random' }, ease: 'expo.out' } },
  flood: { by: 'chars', mask: true, from: { yPercent: 130, duration: 1.2, stagger: { each: 0.04, from: 'center' }, ease: 'power4.out' } },
  night: { by: 'words', from: { opacity: 0, filter: 'blur(16px)', duration: 1.4, stagger: 0.13, ease: 'power1.out' } },
  weeknd: { by: 'lines', mask: true, from: { yPercent: 110, skewY: 6, duration: 1.1, stagger: 0.12, ease: 'expo.out' } },
  tide: { by: 'words', from: { opacity: 0, y: 50, duration: 1.4, stagger: 0.12, ease: 'sine.out' } },
  metal: { by: 'chars', from: { opacity: 0, scaleY: 4, skewX: -35, transformOrigin: '50% 100%', duration: 0.55, stagger: 0.02, ease: 'expo.out' } },
  file: { by: 'chars', from: { opacity: 0, duration: 0.01, stagger: 0.04, ease: 'none' } },
  record: { by: 'lines', mask: true, from: { yPercent: 110, rotation: 5, duration: 1.2, stagger: 0.12, ease: 'expo.out' } },
};

export interface Card { el: HTMLElement; enter: () => void; leave: () => void }

/** Smooth scrolling. Skipped for reduced motion, which leaves a plain, complete page. */
export function smoothScroll() {
  const s = ScrollSmoother.create({ wrapper: '#smooth-wrapper', content: '#smooth-content', smooth: 1.4, smoothTouch: 0.1 });
  gsap.from('.panel', { opacity: 0, x: -60, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '#archive', start: 'top 45%', toggleActions: 'play none none reverse' } });
  return s;
}

/** Text sits still on a fixed layer while the world moves behind it. */
export function card(el: HTMLElement, id: string): Card {
  const e = ENTRANCE[id]!, copy = el.firstElementChild as HTMLElement, head = copy.querySelector<HTMLElement>('h1, h2');
  let parts: Element[] = [], on = false;
  const rest = [...copy.children].flatMap(c => c === head ? [] : c.matches('.guess') ? [...c.children] : [c]).filter(c => !c.matches('.reveal'));
  if (head) SplitText.create(head, { type: e.by === 'chars' ? 'words,chars' : e.by, mask: e.mask ? e.by : undefined, autoSplit: true, onSplit: s => { parts = s[e.by]; } });
  const line = copy.querySelector('.chart path'), words = [...copy.querySelectorAll('.typed span')], all = () => [el, ...parts, ...rest, ...words, ...(line ? [line] : [])];
  gsap.set(el, { opacity: 0 });
  return {
    el,
    enter() {
      if (on) return; on = true; el.classList.add('on');
      gsap.killTweensOf(all()); gsap.set([...parts, ...rest, ...words], { clearProps: 'transform,opacity,filter' }); gsap.set(el, { opacity: 1 });
      if (parts.length) gsap.from(parts, { ...e.from });
      if (rest.length) gsap.from(rest, { opacity: 0, y: 24, duration: 0.8, stagger: 0.1, delay: head ? 0.25 : 0, ease: 'power3.out' });
      if (line) gsap.fromTo(line, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, delay: 0.5, ease: 'power1.inOut' });
      if (words.length) gsap.from(words, { opacity: 0, duration: 0.4, stagger: 0.07, delay: 0.4 });
    },
    leave() { if (!on) return; on = false; el.classList.remove('on'); gsap.to(el, { opacity: 0, duration: 0.4, ease: 'power1.out', overwrite: true }); },
  };
}
