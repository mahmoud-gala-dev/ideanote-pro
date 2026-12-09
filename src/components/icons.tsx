import {
  BookOpen,
  Briefcase,
  Code2,
  Feather,
  Folder,
  Gamepad2,
  Lightbulb,
  Palette,
  Rocket,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import type { ComponentType } from 'react';

export const ICONS: Record<string, ComponentType<{ size?: number | string }>> = {
  feather: Feather,
  sparkles: Sparkles,
  gamepad: Gamepad2,
  'book-open': BookOpen,
  code: Code2,
  lightbulb: Lightbulb,
  target: Target,
  briefcase: Briefcase,
  palette: Palette,
  rocket: Rocket,
  star: Star,
  folder: Folder,
};

export function ProjectIcon({ name, size = 12 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? Folder;
  return <Icon size={size} />;
}
