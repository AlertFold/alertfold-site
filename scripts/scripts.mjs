// Finds the <script> elements of a built page, in upper or lower case, also when the
// end tag has spaces or attributes.
export const findScripts = (html) => {
  const scripts = [];
  const lower = html.toLowerCase();
  let pos = 0;
  while ((pos = lower.indexOf('<script', pos)) !== -1) {
    const next = lower[pos + 7];
    if (next && !/[\s/>]/.test(next)) {
      pos += 7;
      continue;
    }
    const openEnd = lower.indexOf('>', pos + 7);
    if (openEnd === -1) break;
    const attrs = html.slice(pos + 7, openEnd);
    let closeStart = -1;
    let search = openEnd + 1;
    while ((search = lower.indexOf('</script', search)) !== -1) {
      const endNext = lower[search + 8];
      if (!endNext || /[\s>]/.test(endNext)) {
        closeStart = search;
        break;
      }
      search += 8;
    }
    const closeEnd = closeStart === -1 ? -1 : lower.indexOf('>', closeStart + 8);
    const body = closeStart === -1 ? html.slice(openEnd + 1) : html.slice(openEnd + 1, closeStart);
    scripts.push({ attrs, body });
    pos = closeEnd === -1 ? html.length : closeEnd + 1;
  }
  return scripts;
};
