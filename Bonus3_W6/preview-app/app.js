// Tiny interactive surface so the preview audit can measure INP from a real interaction.
const form = document.querySelector('#composer');
const feed = document.querySelector('#feed');
const input = document.querySelector('#caption');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const item = document.createElement('li');
  item.textContent = input.value.trim() || 'Untitled post';
  feed.prepend(item);
  input.value = '';
});
