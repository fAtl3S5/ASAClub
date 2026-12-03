// One page-scroll lock for every dialog: it holds while any dialog is open, so dialogs opening over each other (or a
// dialog mounted twice) can't leave the page stuck without scroll.
let holders = 0;
export function lockScroll(): () => void {
  holders += 1;
  document.body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    if (holders === 0) document.body.style.overflow = '';
  };
}
