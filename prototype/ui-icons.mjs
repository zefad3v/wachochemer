// The sprite's symbol IDs are the semantic icon register shared with index.html.
const sprite = './assets/tabler/icons-3.61.0.svg';

export function icon(name) {
  return `<svg class="ui-icon" data-icon="${name}" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="${sprite}#${name}"></use></svg>`;
}
