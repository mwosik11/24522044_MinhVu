import axe from 'axe-core';

/** Runs axe-core on a rendered container. Color contrast needs a real browser, so it is skipped here. */
export async function axeViolations(container: Element) {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}