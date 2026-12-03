// One observer for the whole collection. Only visible premium cards animate; scrolling a large collection
// does not keep the decoration of every card running or cause React renders on each animation frame.
const cards = new Map<HTMLElement, boolean>();
let observer: IntersectionObserver | undefined;

function update(card: HTMLElement, visible: boolean) {
  card.dataset.motion = visible && !document.hidden ? 'on' : 'off';
}

function visibilityChanged() {
  cards.forEach((visible, card) => update(card, visible));
}

export function observeCardMotion(card: HTMLElement): () => void {
  if (cards.size === 0) {
    document.addEventListener('visibilitychange', visibilityChanged);
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const element = entry.target as HTMLElement;
          if (!cards.has(element)) return;
          cards.set(element, entry.isIntersecting);
          update(element, entry.isIntersecting);
        });
      }, { threshold: 0 });
    }
  }
  cards.set(card, !observer);
  update(card, !observer);
  observer?.observe(card);
  return () => {
    observer?.unobserve(card);
    cards.delete(card);
    delete card.dataset.motion;
    if (cards.size === 0) {
      observer?.disconnect();
      observer = undefined;
      document.removeEventListener('visibilitychange', visibilityChanged);
    }
  };
}
