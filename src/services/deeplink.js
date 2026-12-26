// dai://join/<address> and https://iamai.kg/explorer/#join/<address>
// both name the space. The phone leases compute to that address.

const ADDRESS = '(dai[0-9a-f]{40})';

export function addressFromDeeplink(url) {
  const text = String(url || '').trim();
  if (!text) return '';
  const patterns = [
    new RegExp('#join/' + ADDRESS, 'i'),
    new RegExp('^dai://(?:join/)?' + ADDRESS, 'i'),
    new RegExp('intent://join/' + ADDRESS, 'i'),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) return 'dai' + match[1].slice(3).toLowerCase();
  }
  return '';
}
