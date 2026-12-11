import { NetworkCredential } from './data';

export interface LocationPhotoPreset {
  id: string;
  label: string;
  subtitle: string;
  dataUrl: string;
}

function makePresetSvg(
  bg1: string,
  bg2: string,
  accent: string,
  badge: string
): string {
  const safeBadge = badge
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="${accent}" stroke-opacity="0.14" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="800" height="500" fill="url(#g)"/>
    <rect width="800" height="500" fill="url(#grid)"/>
    <circle cx="650" cy="100" r="150" fill="${accent}" fill-opacity="0.12"/>
    <circle cx="140" cy="400" r="170" fill="${accent}" fill-opacity="0.10"/>
    <circle cx="400" cy="235" r="105" fill="#ffffff" fill-opacity="0.72" stroke="${accent}" stroke-opacity="0.22" stroke-width="2"/>
    <g transform="translate(340, 175)" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round">
      <path d="M12 68 C42 38, 78 38, 108 68"/>
      <path d="M32 88 C50 70, 70 70, 88 88"/>
      <circle cx="60" cy="108" r="7" fill="${accent}" stroke="none"/>
      <path d="M-8 46 C32 6, 88 6, 128 46" stroke-opacity="0.42"/>
    </g>
    <text x="400" y="385" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="700" letter-spacing="3" fill="${accent}" fill-opacity="0.78">${safeBadge}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const LOCATION_PHOTO_PRESETS: LocationPhotoPreset[] = [
  {
    id: 'smart-lab',
    label: 'Smart City Lab',
    subtitle: 'Main Research Floor',
    dataUrl: makePresetSvg('#eff6ff', '#dbeafe', '#2563eb', 'SMART CITY LAB'),
  },
  {
    id: 'iot-wing',
    label: 'IoT & Sensors Wing',
    subtitle: 'Hardware Prototyping',
    dataUrl: makePresetSvg('#ecfeff', '#cffafe', '#0891b2', 'IOT & SENSORS'),
  },
  {
    id: 'robotics-bay',
    label: 'Robotics & AI Bay',
    subtitle: 'Compute & Vision Lab',
    dataUrl: makePresetSvg('#f5f3ff', '#ede9fe', '#7c3aed', 'AI & ROBOTICS'),
  },
  {
    id: 'conference-hall',
    label: 'Seminar & Demo Hall',
    subtitle: 'Presentations & Reviews',
    dataUrl: makePresetSvg('#ecfdf5', '#d1fae5', '#059669', 'SEMINAR HALL'),
  },
  {
    id: 'server-rack',
    label: 'Network & Server Room',
    subtitle: 'Core Routing & Gateway',
    dataUrl: makePresetSvg('#f8fafc', '#e2e8f0', '#0f172a', 'NETWORK CORE'),
  },
  {
    id: 'campus-outdoor',
    label: 'Campus Outdoor Zone',
    subtitle: 'LoRaWAN & Field Grid',
    dataUrl: makePresetSvg('#fffbeb', '#fef3c7', '#d97706', 'FIELD ZONE'),
  },
];

export const SECURITY_TYPES: Array<{
  value: NonNullable<NetworkCredential['securityType']>;
  label: string;
  hint: string;
}> = [
  { value: 'WPA2/WPA3', label: 'WPA2 / WPA3', hint: 'Standard Wi-Fi password' },
  { value: 'Enterprise (802.1X)', label: 'Enterprise (802.1X)', hint: 'Username + Password login' },
  { value: 'Open + Captive Portal', label: 'Captive Portal', hint: 'Browser portal credentials' },
  { value: 'Other', label: 'Other / Custom', hint: 'Router or custom network' },
];

export function getNetworkShareUrl(origin: string, locationId?: string): string {
  const base = `${origin.replace(/\/$/, '')}/network-credentials`;
  if (locationId) {
    return `${base}?location=${encodeURIComponent(locationId)}`;
  }
  return base;
}

export function formatWifiClipboardText(cred: NetworkCredential): string {
  const lines = [
    `Locations: ${cred.locationNames.join(', ') || 'General'}`,
    `Wi-Fi / Network Name: ${cred.networkName}`,
  ];
  if (cred.username) lines.push(`Username: ${cred.username}`);
  lines.push(`Password: ${cred.password}`);
  if (cred.securityType) lines.push(`Security: ${cred.securityType}`);
  if (cred.notes) lines.push(`Notes: ${cred.notes}`);
  return lines.join('\n');
}
