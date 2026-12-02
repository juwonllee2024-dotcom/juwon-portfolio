const status = document.getElementById('status');
function openTarget() {
  const element = document.getElementById(location.hash.slice(1));
  if (element instanceof HTMLDetailsElement) element.open = true;
}
window.addEventListener('hashchange', openTarget);
openTarget();
document.addEventListener('click', async (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (link) {
    const target = document.getElementById(link.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
  }
  const button = event.target.closest('button[data-copy]');
  if (!button) return;
  const source = document.getElementById(button.dataset.copy);
  try {
    await navigator.clipboard.writeText(source.textContent);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(source);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand('copy')) {
      button.textContent = '선택한 글을 복사하세요';
      status.textContent = button.textContent;
      return;
    }
  }
  button.textContent = '복사 완료';
  status.textContent = button.closest('details').querySelector('strong').textContent + ' 복사 완료';
  setTimeout(() => { button.textContent = '프롬프트 복사'; }, 1600);
});
