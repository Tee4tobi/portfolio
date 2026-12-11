// Cover page: the folder swings open and papers fly out before the work page loads
(() => {
  const trigger = document.querySelector('.folder-trigger');
  const front = trigger && trigger.querySelector('.folder-front');
  if (!front || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const peek = trigger.querySelector('.folder-peek');
  ['pink', 'green', 'yellow', 'lilac'].forEach((colour) => {
    const sheet = document.createElement('div');
    sheet.className = `flying-sheet sheet-${colour}`;
    sheet.setAttribute('aria-hidden', 'true');
    peek.before(sheet);
  });

  trigger.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let "open in new tab" work
    e.preventDefault();
    if (trigger.classList.contains('opening')) return;
    trigger.classList.add('opening');
    setTimeout(() => { window.location.href = trigger.href; }, 1150);
  });

  // Close the folder again if the visitor comes back with the Back button
  window.addEventListener('pageshow', () => trigger.classList.remove('opening'));
})();
