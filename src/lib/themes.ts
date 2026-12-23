import type { ThemeDefinition } from './types';

export const CHAT_THEMES: ThemeDefinition[] = [
  {
    id: 'classic',
    name: 'Classic IG',
    description: 'Signature purple-pink gradient',
    swatch: 'linear-gradient(135deg, #5B51D8 0%, #C13584 55%, #E1306C 100%)',
    ownBubbleStyle: 'linear-gradient(135deg, #5B51D8 0%, #833AB4 50%, #C13584 100%)',
    ownBubbleText: '#FFFFFF',
    accentColor: '#C13584',
    chatBgDark: '#000000',
    chatBgLight: '#FFFFFF',
  },
  {
    id: 'rose',
    name: 'Love & Rose',
    description: 'Soft romantic rose',
    swatch: 'linear-gradient(135deg, #FB7185 0%, #E11D48 100%)',
    ownBubbleStyle: 'linear-gradient(135deg, #F43F5E 0%, #BE123C 100%)',
    ownBubbleText: '#FFFFFF',
    accentColor: '#F43F5E',
    chatBgDark: 'radial-gradient(circle at top right, #1f0a12 0%, #000000 55%)',
    chatBgLight: 'radial-gradient(circle at top right, #fff1f2 0%, #FFFFFF 60%)',
  },
  {
    id: 'lavender',
    name: 'Lavender Mist',
    description: 'Calm violet mood',
    swatch: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
    ownBubbleStyle: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
    ownBubbleText: '#FFFFFF',
    accentColor: '#8B5CF6',
    chatBgDark: 'radial-gradient(circle at bottom left, #120d26 0%, #000000 60%)',
    chatBgLight: 'radial-gradient(circle at bottom left, #f5f3ff 0%, #FFFFFF 60%)',
  },
  {
    id: 'ocean',
    name: 'Midnight Ocean',
    description: 'Deep blue calm',
    swatch: 'linear-gradient(135deg, #0EA5E9 0%, #2563EB 100%)',
    ownBubbleStyle: 'linear-gradient(135deg, #0284C7 0%, #1D4ED8 100%)',
    ownBubbleText: '#FFFFFF',
    accentColor: '#0EA5E9',
    chatBgDark: 'radial-gradient(circle at top left, #071929 0%, #000000 60%)',
    chatBgLight: 'radial-gradient(circle at top left, #f0f9ff 0%, #FFFFFF 60%)',
  },
  {
    id: 'sunset',
    name: 'Golden Sunset',
    description: 'Warm amber & coral',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)',
    ownBubbleStyle: 'linear-gradient(135deg, #EA580C 0%, #DB2777 100%)',
    ownBubbleText: '#FFFFFF',
    accentColor: '#F97316',
    chatBgDark: 'radial-gradient(circle at top right, #231109 0%, #000000 60%)',
    chatBgLight: 'radial-gradient(circle at top right, #fff7ed 0%, #FFFFFF 60%)',
  },
  {
    id: 'mono',
    name: 'Minimal Mono',
    description: 'Clean understated look',
    swatch: 'linear-gradient(135deg, #374151 0%, #111827 100%)',
    ownBubbleStyle: '#3797F0',
    ownBubbleText: '#FFFFFF',
    accentColor: '#3797F0',
    chatBgDark: '#000000',
    chatBgLight: '#FFFFFF',
  },
];

export function getThemeById(id: string): ThemeDefinition {
  return CHAT_THEMES.find((t) => t.id === id) ?? CHAT_THEMES[0];
}
