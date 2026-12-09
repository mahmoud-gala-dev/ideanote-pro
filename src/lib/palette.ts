import type { ColorKey } from '../types';

export interface ColorTokens {
  key: ColorKey;
  labelAr: string;
  labelEn: string;
  solid: string;
  solidHover: string;
  text: string;
  soft: string;
  softText: string;
  border: string;
}

export const SENTENCE_COLORS: ColorTokens[] = [
  {
    key: 'blue',
    labelAr: 'أزرق',
    labelEn: 'Blue',
    solid: '#2563EB',
    solidHover: '#1D4ED8',
    text: '#FFFFFF',
    soft: '#DBEAFE',
    softText: '#1E3A8A',
    border: '#3B82F6',
  },
  {
    key: 'green',
    labelAr: 'أخضر',
    labelEn: 'Green',
    solid: '#2F9E4F',
    solidHover: '#268043',
    text: '#FFFFFF',
    soft: '#DCFCE7',
    softText: '#14532D',
    border: '#34D399',
  },
  {
    key: 'purple',
    labelAr: 'بنفسجي',
    labelEn: 'Purple',
    solid: '#7C3AED',
    solidHover: '#6D28D9',
    text: '#FFFFFF',
    soft: '#EDE9FE',
    softText: '#4C1D95',
    border: '#A78BFA',
  },
  {
    key: 'orange',
    labelAr: 'برتقالي',
    labelEn: 'Orange',
    solid: '#EA7317',
    solidHover: '#C2410C',
    text: '#FFFFFF',
    soft: '#FFEDD5',
    softText: '#7C2D12',
    border: '#FB923C',
  },
  {
    key: 'pink',
    labelAr: 'وردي',
    labelEn: 'Pink',
    solid: '#DB2777',
    solidHover: '#BE185D',
    text: '#FFFFFF',
    soft: '#FCE7F3',
    softText: '#831843',
    border: '#F472B6',
  },
  {
    key: 'yellow',
    labelAr: 'أصفر',
    labelEn: 'Yellow',
    solid: '#D9A21B',
    solidHover: '#B7860F',
    text: '#FFFFFF',
    soft: '#FEF3C7',
    softText: '#78350F',
    border: '#FBBF24',
  },
  {
    key: 'cyan',
    labelAr: 'سماوي',
    labelEn: 'Cyan',
    solid: '#0E9FB5',
    solidHover: '#0B7F91',
    text: '#FFFFFF',
    soft: '#CFFAFE',
    softText: '#164E63',
    border: '#22D3EE',
  },
  {
    key: 'slate',
    labelAr: 'رمادي',
    labelEn: 'Slate',
    solid: '#475569',
    solidHover: '#334155',
    text: '#FFFFFF',
    soft: '#E2E8F0',
    softText: '#1E293B',
    border: '#94A3B8',
  },
];

export const COLOR_KEYS: ColorKey[] = SENTENCE_COLORS.map((c) => c.key);

export function colorTokens(key: ColorKey): ColorTokens {
  return SENTENCE_COLORS.find((c) => c.key === key) ?? SENTENCE_COLORS[0];
}

export function isColorKey(value: unknown): value is ColorKey {
  return typeof value === 'string' && COLOR_KEYS.includes(value as ColorKey);
}

export const FONT_SIZES = [12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32];

export const PROJECT_ICONS = [
  'feather',
  'sparkles',
  'gamepad',
  'book-open',
  'code',
  'lightbulb',
  'target',
  'briefcase',
  'palette',
  'rocket',
  'star',
  'folder',
];
