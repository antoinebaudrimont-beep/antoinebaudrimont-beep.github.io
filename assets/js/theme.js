const root = document.documentElement;
const theme = document.querySelector('#theme');

try {
  const saved = localStorage.getItem('theme');
  if (['light', 'dark'].includes(saved)) theme.value = saved;
} catch {}

function render() {
  root.dataset.theme = theme.value;
  theme.title = theme.selectedOptions[0].text;
}

theme.onchange = () => {
  render();
  try {
    if (theme.value === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', theme.value);
  } catch {}
};
render();
theme.parentElement.hidden = false;
