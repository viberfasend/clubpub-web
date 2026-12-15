// Applies a stored color scheme before first paint. Spec: §7.6
try {
  document.querySelector('meta[name="color-scheme"]').content = localStorage.getItem('color-scheme') ?? 'light dark';
} catch {}
