export function safeHttpsUrl(url?: string | null): string {
  const clean = (url || '').trim();
  return clean.startsWith('https://') ? clean : '#';
}
