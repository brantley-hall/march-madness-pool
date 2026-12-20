const code = location.hash.slice(1);
if (/^[a-f0-9]{64}$/.test(code)) {
  const form = document.getElementById('scoreboard-unlock');
  history.replaceState(null, '', location.pathname);
  form.elements.namedItem('code').value = code;
  form.submit();
}
