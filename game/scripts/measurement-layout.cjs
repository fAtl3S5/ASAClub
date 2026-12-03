const assert = require('node:assert/strict');

module.exports = async function measurementLayout(page) {
  const issues = await page.locator('.athlete-state-page').evaluate(root => {
    const issues = [];
    const controls = [...root.querySelectorAll('input,select,textarea,button,summary,h1,h2,legend,.state-field > span,.state-scale-heading > label')]
      .filter(el => el.checkVisibility() && el.getBoundingClientRect().width > 0);
    const bounds = root.getBoundingClientRect();
    for (const [i, el] of controls.entries()) {
      const a = el.getBoundingClientRect();
      const name = el.getAttribute('name') || el.textContent.trim().slice(0,45) || el.tagName;
      if (a.left < bounds.left - 1 || a.right > bounds.right + 1) issues.push('outside workspace: ' + name);
      for (const other of controls.slice(i + 1)) {
        if (el.contains(other) || other.contains(el)) continue;
        const b = other.getBoundingClientRect();
        if (Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 && Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1)
          issues.push('overlap: ' + name + ' / ' + (other.getAttribute('name') || other.textContent.trim().slice(0,45)));
      }
    }
    for (const field of root.querySelectorAll('.state-field')) {
      if (!field.checkVisibility()) continue;
      const label = field.querySelector('span'), input = field.querySelector('input,select');
      if (label && input && input.getBoundingClientRect().top - label.getBoundingClientRect().bottom > 24)
        issues.push('excessive label spacing: ' + input.name);
    }
    return issues;
  });
  assert.deepEqual(issues,[],page.url());
  assert.ok(await page.locator('.main-content').evaluate(el => el.scrollWidth <= el.clientWidth + 1),'no horizontal overflow');
};
