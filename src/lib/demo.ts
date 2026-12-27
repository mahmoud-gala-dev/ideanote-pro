import type {
  Category,
  ColorKey,
  Project,
  Sentence,
  SentenceGroup,
  SentenceLink,
  SentenceType,
  Snippet,
} from '../types';
import { nowIso } from './id';

/**
 * The demo project. Every row it creates carries a `demo_` id prefix, so removing the demo
 * is a filter, never a guess, and adding it twice can never leave duplicates behind.
 */
export const DEMO_PREFIX = 'demo_';
export const DEMO_MAIN_PROJECT_ID = 'demo_prj_main';
export const DEMO_FREE_PROJECT_ID = 'demo_prj_free';
const DEMO_QUOTE_TYPE_ID = 'demo_type_quote';
const DEMO_CATEGORY_ID = 'demo_cat_templates';

export function isDemoId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(DEMO_PREFIX);
}

export interface DemoBundle {
  projects: Project[];
  sentences: Sentence[];
  groups: SentenceGroup[];
  snippets: Snippet[];
  categories: Category[];
  types: SentenceType[];
  links: SentenceLink[];
}

interface DemoSlice {
  projects: Project[];
  sentences: Sentence[];
  snippets: Snippet[];
  categories: Category[];
  groups: SentenceGroup[];
  types: SentenceType[];
  links: SentenceLink[];
}

/** Removes every demo row and leaves the user's own data untouched. */
export function stripDemo<T extends DemoSlice>(data: T): T {
  return {
    ...data,
    projects: data.projects.filter((p) => !isDemoId(p.id)),
    sentences: data.sentences.filter((s) => !isDemoId(s.id) && !isDemoId(s.projectId)),
    groups: data.groups.filter((g) => !isDemoId(g.id) && !isDemoId(g.projectId)),
    snippets: data.snippets.filter((s) => !isDemoId(s.id)),
    categories: data.categories.filter((c) => !isDemoId(c.id)),
    types: data.types.filter((t) => !isDemoId(t.id)),
    links: data.links.filter((l) => !isDemoId(l.id) && !isDemoId(l.projectId)),
  };
}

export interface DemoStatus {
  present: boolean;
  projects: number;
  sentences: number;
  snippets: number;
}

export function demoStatus(data: Pick<DemoSlice, 'projects' | 'sentences' | 'snippets'>): DemoStatus {
  const projects = data.projects.filter((p) => isDemoId(p.id)).length;
  const sentences = data.sentences.filter((s) => isDemoId(s.projectId) && !s.deletedAt).length;
  const snippets = data.snippets.filter((s) => isDemoId(s.id) && !s.deletedAt).length;
  return { present: projects > 0, projects, sentences, snippets };
}

interface Seed {
  content: string;
  type?: string | null;
  color: ColorKey;
  override?: ColorKey;
  group?: string;
  note?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  fontSize?: number;
  align?: 'right' | 'center' | 'left';
  ownLine?: boolean;
  favorite?: boolean;
  trash?: boolean;
  x?: number;
  y?: number;
}

const TYPE_COLORS: Record<string, ColorKey> = {
  idea: 'blue',
  note: 'yellow',
  question: 'purple',
  task: 'green',
  quote: 'rose',
};

export function buildDemoData(now = nowIso()): DemoBundle {
  const projects: Project[] = [
    {
      id: DEMO_MAIN_PROJECT_ID,
      name: 'مشروع تجريبي — كل المزايا',
      description: 'مثال جاهز: ترتيب، مجموعات، ألوان، تنسيق، ملاحظات ومفضلة. احذفه من الإعدادات في أي وقت.',
      color: 'violet',
      icon: 'sparkles',
      layout: 'flow',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      pinned: true,
    },
    {
      id: DEMO_FREE_PROJECT_ID,
      name: 'مشروع تجريبي — لوحة حرة',
      description: 'نفس الفكرة على لوحة حرة: تسحب كل جملة وتحدد مكانها بنفسك.',
      color: 'sky',
      icon: 'rocket',
      layout: 'free',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      pinned: false,
    },
  ];

  const groups: SentenceGroup[] = [
    { id: 'demo_grp_order', projectId: DEMO_MAIN_PROJECT_ID, name: '١) السحب والترتيب', color: 'cyan', collapsed: false, createdAt: now, updatedAt: now },
    { id: 'demo_grp_colors', projectId: DEMO_MAIN_PROJECT_ID, name: '٢) الألوان والأنواع', color: 'pink', collapsed: false, createdAt: now, updatedAt: now },
    { id: 'demo_grp_format', projectId: DEMO_MAIN_PROJECT_ID, name: '٣) تنسيق النص', color: 'indigo', collapsed: false, createdAt: now, updatedAt: now },
    { id: 'demo_grp_folded', projectId: DEMO_MAIN_PROJECT_ID, name: '٤) مجموعة مطوية — دوس على العنوان', color: 'slate', collapsed: true, createdAt: now, updatedAt: now },
  ];

  const types: SentenceType[] = [
    { id: DEMO_QUOTE_TYPE_ID, name: 'اقتباس', color: 'rose', createdAt: now },
  ];

  const categories: Category[] = [
    { id: DEMO_CATEGORY_ID, name: 'قوالب جاهزة', color: 'cyan' },
  ];

  const mainSeeds: Seed[] = [
    {
      content: 'ده مشروع تجريبي كامل: كل جملة هنا بتشرح ميزة، وجرّب تعدّل فيها براحتك.',
      type: 'idea',
      color: TYPE_COLORS.idea,
      bold: true,
      fontSize: 17,
      ownLine: true,
      favorite: true,
      note: 'مشروع تجريبي — بيتحذف ويرجع من الإعدادات ← المشروع التجريبي.',
    },
    {
      content: 'اسحب أي جملة من المقبض اللي على جنبها وسيبها في مكان جديد — الترتيب بيتحفظ لوحده.',
      type: 'task',
      color: TYPE_COLORS.task,
      group: 'demo_grp_order',
      note: 'المقبض بيظهر مع الماوس. على الموبايل اضغط مطوّل على الجملة واسحب.',
    },
    {
      content: 'لو سحبت جملة وسيبتها فوق جملة تانية، بيتعمل دمج: نص الجملتين يبقى جملة واحدة.',
      type: 'note',
      color: TYPE_COLORS.note,
      group: 'demo_grp_order',
    },
    {
      content: 'وتقدر تسحب جملة من المشروع ده لمشروع تاني في القائمة الجانبية.',
      type: 'note',
      color: TYPE_COLORS.note,
      group: 'demo_grp_order',
    },
    {
      content: 'واضغط Ctrl وانت بتسحب جملة: هتاخد نسخة منها في المكان الجديد، والأصل يفضل مكانه.',
      type: 'task',
      color: TYPE_COLORS.task,
      group: 'demo_grp_order',
    },
    {
      content: 'المجموعة نفسها بتتحرك من عنوانها، وكل جملها بتتحرك مع بعض.',
      type: 'idea',
      color: TYPE_COLORS.idea,
      group: 'demo_grp_order',
    },
    {
      content: 'كل نوع جملة له لون: فكرة، ملاحظة، سؤال، مهمة.',
      type: 'idea',
      color: TYPE_COLORS.idea,
      group: 'demo_grp_colors',
    },
    {
      content: 'غيّر لون النوع من الإعدادات، وكل جمله بتتغير مع بعض في نفس اللحظة.',
      type: 'note',
      color: TYPE_COLORS.note,
      group: 'demo_grp_colors',
    },
    {
      content: 'والجملة دي لونها مخصص، مش لون نوعها.',
      type: 'idea',
      color: TYPE_COLORS.idea,
      override: 'orange',
      group: 'demo_grp_colors',
    },
    {
      content: 'ودي من نوع «اقتباس» ضفناه من الإعدادات.',
      type: 'quote',
      color: TYPE_COLORS.quote,
      group: 'demo_grp_colors',
    },
    { content: 'الجملة دي عريضة (Bold).', color: TYPE_COLORS.note, group: 'demo_grp_format', bold: true },
    { content: 'ودي مايلة (Italic).', color: TYPE_COLORS.note, group: 'demo_grp_format', italic: true },
    { content: 'ودي تحتها خط.', color: TYPE_COLORS.note, group: 'demo_grp_format', underline: true },
    { content: 'ودي عليها شطب.', color: TYPE_COLORS.note, group: 'demo_grp_format', strike: true },
    { content: 'جملة بخط كبير', color: TYPE_COLORS.idea, group: 'demo_grp_format', fontSize: 22 },
    { content: 'وجملة بخط صغير', color: TYPE_COLORS.idea, group: 'demo_grp_format', fontSize: 12 },
    { content: 'جملة في نص السطر', color: TYPE_COLORS.idea, group: 'demo_grp_format', align: 'center' },
    {
      content: 'المجموعة دي مطوية — دوس على العنوان عشان تفتحها وتشوف اللي جوّاها.',
      type: 'question',
      color: TYPE_COLORS.question,
      group: 'demo_grp_folded',
    },
    {
      content: 'كل جملها بتتحرك مع بعض ككتلة واحدة.',
      type: 'note',
      color: TYPE_COLORS.note,
      group: 'demo_grp_folded',
    },
    {
      content: 'دبل كليك على أي جملة يعدّل نصها، وEnter يخلّص ويضيف جملة جديدة بعدها.',
      type: 'task',
      color: TYPE_COLORS.task,
    },
    {
      content: 'النجمة بتخلي الجملة في المفضلة، والورقة بتفتح ملاحظة تفضل مع الجملة.',
      type: 'note',
      color: TYPE_COLORS.note,
      favorite: true,
      note: 'دي الملاحظة: بتظهر في التلميح ولما تفتح الجملة.',
    },
    {
      content: 'دبل كليك على أي مكان فاضي في المساحة يضيف جملة جديدة هناك، والكليك العادي بيشيل التحديد بس.',
      type: 'task',
      color: TYPE_COLORS.task,
    },
    {
      content: 'أداة اليد (زرار اليد فوق أو حرف H) بتخليك تسحب المساحة للتنقل، ومسافة + سحب بتنقلك مؤقتًا.',
      type: 'note',
      color: TYPE_COLORS.note,
    },
    {
      content: 'اختصارات سريعة: B وI وU للتنسيق، + و- لحجم الخط، 1 و2 و3 للعرض، Alt+فوق/تحت لتحريك الجملة، F2 للتعديل.',
      type: 'task',
      color: TYPE_COLORS.task,
    },
    {
      content: 'Ctrl+F بحث فوري في الجمل والمشاريع والمقتطفات، وCtrl+Z تراجع عن أي خطوة.',
      type: 'task',
      color: TYPE_COLORS.task,
    },
    {
      content: 'من الشريط فوق: تصدير Markdown وTXT وWord، وطباعة PDF، وزرار «مقال» بيجمع الجمل بالترتيب في مسودة.',
      type: 'idea',
      color: TYPE_COLORS.idea,
    },
    {
      content: 'فيه جملة في سلة المحذوفات عشان تجرّب الاسترجاع من صفحة «المحذوفات».',
      type: 'question',
      color: TYPE_COLORS.question,
    },
    {
      content: 'دي جملة في السلة — استرجعها من صفحة المحذوفات وشوفها رجعت للمشروع.',
      type: 'note',
      color: TYPE_COLORS.note,
      trash: true,
    },
  ];

  const freeSeeds: Seed[] = [
    { content: 'في اللوحة الحرة كل جملة ليها مكان تحدده إنت.', type: 'idea', color: TYPE_COLORS.idea, x: 0, y: 0 },
    { content: 'اسحب الجملة لأي حتة، ومكانها بيتحفظ.', type: 'task', color: TYPE_COLORS.task, x: 340, y: 0 },
    { content: 'مفيدة لترتيب أفكار مش لازم تكون ورا بعض.', type: 'note', color: TYPE_COLORS.note, x: 0, y: 90 },
    { content: 'وترجع لعرض عادي (Flow) من زرار العرض فوق.', type: 'question', color: TYPE_COLORS.question, x: 340, y: 100 },
    { content: 'جرّبها، وبعدها امسح المشروع من الإعدادات.', color: TYPE_COLORS.idea, x: 150, y: 190, override: 'teal' },
  ];

  const sentences: Sentence[] = [];
  const makeSentences = (projectId: string, seeds: Seed[]) => {
    seeds.forEach((seed, index) => {
      sentences.push({
        id: `${projectId}_sen_${index}`,
        projectId,
        content: seed.content,
        note: seed.note ?? '',
        color: seed.color,
        colorOverride: seed.override ?? null,
        typeId: seed.type ? typeIdOf(seed.type) : null,
        groupId: seed.group ?? null,
        textColor: null,
        fontSize: seed.fontSize ?? 15,
        bold: seed.bold ?? false,
        italic: seed.italic ?? false,
        underline: seed.underline ?? false,
        strike: seed.strike ?? false,
        align: seed.align ?? 'right',
        ownLine: seed.ownLine ?? false,
        favorite: seed.favorite ?? false,
        freeX: seed.x ?? null,
        freeY: seed.y ?? null,
        order: index,
        createdAt: now,
        updatedAt: now,
        deletedAt: seed.trash ? now : null,
      });
    });
  };
  makeSentences(DEMO_MAIN_PROJECT_ID, mainSeeds);
  makeSentences(DEMO_FREE_PROJECT_ID, freeSeeds);

  const snippets: Snippet[] = [
    { id: 'demo_snp_open', title: 'افتتاحية مقال', content: 'في السطور الجاية هنتكلم عن المشكلة، وبعدها الحل خطوة بخطوة.', color: 'green', categoryId: DEMO_CATEGORY_ID, tags: ['افتتاحية', 'مقال'], createdAt: now, updatedAt: now, deletedAt: null },
    { id: 'demo_snp_question', title: 'سؤال تفاعلي', content: 'إيه أكتر حاجة وقفت قدامك في المشروع ده؟', color: 'purple', categoryId: DEMO_CATEGORY_ID, tags: ['تفاعل'], createdAt: now, updatedAt: now, deletedAt: null },
    { id: 'demo_snp_cta', title: 'دعوة لاتخاذ إجراء', content: 'لو حابب نبدأ، ابعتلي كلمة «يلا» وأنا أجهّز الخطة.', color: 'orange', categoryId: DEMO_CATEGORY_ID, tags: ['CTA'], createdAt: now, updatedAt: now, deletedAt: null },
    { id: 'demo_snp_check', title: 'قائمة مراجعة قبل النشر', content: 'راجع: الروابط، الصور، الموبايل، السرعة، السيو.', color: 'cyan', categoryId: DEMO_CATEGORY_ID, tags: ['مراجعة'], createdAt: now, updatedAt: now, deletedAt: null },
    { id: 'demo_snp_video', title: 'سكربت فيديو ٦٠ ثانية', content: 'المشكلة في ١٠ ثواني، الحل في ٣٠، النتيجة في ٢٠.', color: 'pink', categoryId: DEMO_CATEGORY_ID, tags: ['فيديو'], createdAt: now, updatedAt: now, deletedAt: null },
  ];

  const links: SentenceLink[] = [
    {
      id: 'demo_lnk_free_0',
      projectId: DEMO_FREE_PROJECT_ID,
      fromId: `${DEMO_FREE_PROJECT_ID}_sen_0`,
      toId: `${DEMO_FREE_PROJECT_ID}_sen_1`,
      createdAt: now,
    },
    {
      id: 'demo_lnk_free_1',
      projectId: DEMO_FREE_PROJECT_ID,
      fromId: `${DEMO_FREE_PROJECT_ID}_sen_0`,
      toId: `${DEMO_FREE_PROJECT_ID}_sen_2`,
      createdAt: now,
    },
    {
      id: 'demo_lnk_free_2',
      projectId: DEMO_FREE_PROJECT_ID,
      fromId: `${DEMO_FREE_PROJECT_ID}_sen_2`,
      toId: `${DEMO_FREE_PROJECT_ID}_sen_3`,
      createdAt: now,
    },
  ];

  return { projects, sentences, groups, snippets, categories, types, links };
}

function typeIdOf(key: string): string | null {
  if (key === 'quote') return DEMO_QUOTE_TYPE_ID;
  return `type_${key}`;
}
