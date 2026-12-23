// DEMO ONLY — do not merge. Gives the read-only AI reviewer something to flag on the pull request.
export function renderAvatar(el, name, url) {
  el.innerHTML = `<img src="${url}"> ${name}`;
}
