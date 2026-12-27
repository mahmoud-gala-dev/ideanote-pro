export type LayoutMode = 'flow' | 'free' | 'vertical';

export type ColorKey =
  | 'blue'
  | 'green'
  | 'purple'
  | 'orange'
  | 'pink'
  | 'yellow'
  | 'cyan'
  | 'slate'
  | 'teal'
  | 'indigo'
  | 'lime'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'brown';

export type TextAlign = 'right' | 'center' | 'left';

export interface Sentence {
  id: string;
  projectId: string;
  content: string;
  note: string;
  color: ColorKey;
  colorOverride: ColorKey | null;
  typeId: string | null;
  groupId: string | null;
  textColor: string | null;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  align: TextAlign;
  /** Forces the tile onto its own line in the flow layout. */
  ownLine: boolean;
  favorite: boolean;
  freeX: number | null;
  freeY: number | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: ColorKey;
  icon: string;
  layout: LayoutMode;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  pinned: boolean;
}

export interface Snippet {
  id: string;
  title: string;
  content: string;
  color: ColorKey;
  categoryId: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Category {
  id: string;
  name: string;
  color: ColorKey;
}

export interface SentenceType {
  id: string;
  name: string;
  color: ColorKey;
  createdAt: string;
}

export interface SentenceGroup {
  id: string;
  projectId: string;
  name: string;
  color: ColorKey;
  collapsed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SentenceLink {
  id: string;
  projectId: string;
  /** Sentence the arrow starts from. */
  fromId: string;
  /** Sentence the arrow points to. */
  toId: string;
  createdAt: string;
}

export interface Revision {
  id: string;
  projectId: string | null;
  action: string;
  detail: string;
  at: string;
}

export interface Settings {
  theme: 'dark' | 'light';
  fontFamily: 'cairo' | 'tajawal' | 'readex';
  baseFontSize: number;
  bilingualLabels: boolean;
}

export interface TabState {
  scrollTop: number;
  selection: string[];
}

export interface UiState {
  openProjectIds: string[];
  activeProjectId: string | null;
  tabs: Record<string, TabState>;
}

export interface AppData {
  version: number;
  projects: Project[];
  sentences: Sentence[];
  snippets: Snippet[];
  categories: Category[];
  groups: SentenceGroup[];
  types: SentenceType[];
  links: SentenceLink[];
  revisions: Revision[];
  settings: Settings;
  ui: UiState;
}

export type RouteName =
  | 'home'
  | 'projects'
  | 'snippets'
  | 'favorites'
  | 'trash'
  | 'settings'
  | 'project';

export interface Route {
  name: RouteName;
  projectId?: string | null;
}

export type PanelTab = 'merge' | 'info' | 'history';

export interface SearchFilters {
  kind: 'all' | 'projects' | 'sentences' | 'snippets';
  projectId: string | null;
  color: ColorKey | null;
  favoriteOnly: boolean;
  from: string | null;
  to: string | null;
}

export type SearchHitType = 'project' | 'sentence' | 'snippet';

export interface SearchHit {
  type: SearchHitType;
  id: string;
  projectId: string | null;
  title: string;
  excerpt: string;
  color: ColorKey;
  at: string;
}

export interface MergeOptions {
  separator: 'space' | 'newline' | 'comma' | 'custom';
  custom: string;
}

export type SplitMode = 'punctuation' | 'comma' | 'line' | 'words' | 'custom';

export interface SplitOptions {
  mode: SplitMode;
  custom: string;
  wordsPerPart: number;
}
