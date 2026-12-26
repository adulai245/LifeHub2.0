export interface Category {
  id: string;
  name: string;
  iconName: string;
  color: string;
  bgLight: string;
  borderColor: string;
  shortName?: string;
  colorHex?: string;
  badgeBg?: string;
  badgeText?: string;
  icon?: string;
}

export const PERSONAL_DEVELOPMENT_CATEGORIES: Category[] = [
  { id: 'saude_fisico', name: 'Saúde & Físico', shortName: 'Saúde', colorHex: '#4B5563', badgeBg: 'bg-zinc-500/10', badgeText: 'text-zinc-600 dark:text-zinc-300', icon: 'Activity', iconName: 'Activity', color: 'text-zinc-700 dark:text-zinc-300', bgLight: 'bg-zinc-500/10', borderColor: 'border-zinc-400/30' },
  { id: 'mente_mindfulness', name: 'Mente & Estoicismo', shortName: 'Mente', colorHex: '#64748B', badgeBg: 'bg-slate-500/10', badgeText: 'text-slate-600 dark:text-slate-300', icon: 'Brain', iconName: 'Brain', color: 'text-slate-700 dark:text-slate-300', bgLight: 'bg-slate-500/10', borderColor: 'border-slate-400/30' },
  { id: 'aprendizado_intelecto', name: 'Estudos & Intelecto', shortName: 'Estudos', colorHex: '#334155', badgeBg: 'bg-slate-500/10', badgeText: 'text-slate-700 dark:text-slate-300', icon: 'BookOpen', iconName: 'BookOpen', color: 'text-slate-700 dark:text-slate-300', bgLight: 'bg-slate-500/10', borderColor: 'border-slate-400/30' },
  { id: 'produtividade_foco', name: 'Produtividade & Foco', shortName: 'Foco', colorHex: '#1F2937', badgeBg: 'bg-neutral-500/10', badgeText: 'text-neutral-700 dark:text-neutral-300', icon: 'Flame', iconName: 'Flame', color: 'text-neutral-700 dark:text-neutral-300', bgLight: 'bg-neutral-500/10', borderColor: 'border-neutral-400/30' },
  { id: 'carreira_profissional', name: 'Carreira & Negócios', shortName: 'Carreira', colorHex: '#52525B', badgeBg: 'bg-zinc-500/10', badgeText: 'text-zinc-700 dark:text-zinc-300', icon: 'Briefcase', iconName: 'Briefcase', color: 'text-zinc-700 dark:text-zinc-300', bgLight: 'bg-zinc-500/10', borderColor: 'border-zinc-400/30' },
  { id: 'financas_investimentos', name: 'Finanças & Riqueza', shortName: 'Finanças', colorHex: '#374151', badgeBg: 'bg-gray-500/10', badgeText: 'text-gray-700 dark:text-gray-300', icon: 'Wallet', iconName: 'Wallet', color: 'text-gray-700 dark:text-gray-300', bgLight: 'bg-gray-500/10', borderColor: 'border-gray-400/30' },
  { id: 'relacionamentos_social', name: 'Relações & Família', shortName: 'Família', colorHex: '#71717A', badgeBg: 'bg-zinc-500/10', badgeText: 'text-zinc-600 dark:text-zinc-300', icon: 'Heart', iconName: 'Heart', color: 'text-zinc-700 dark:text-zinc-300', bgLight: 'bg-zinc-500/10', borderColor: 'border-zinc-400/30' },
  { id: 'espiritualidade_proposito', name: 'Espiritualidade', shortName: 'Espírito', colorHex: '#475569', badgeBg: 'bg-slate-500/10', badgeText: 'text-slate-600 dark:text-slate-300', icon: 'Compass', iconName: 'Compass', color: 'text-slate-700 dark:text-slate-300', bgLight: 'bg-slate-500/10', borderColor: 'border-slate-400/30' },
  { id: 'criatividade_hobbies', name: 'Criatividade & Lazer', shortName: 'Criatividade', colorHex: '#94A3B8', badgeBg: 'bg-slate-500/10', badgeText: 'text-slate-600 dark:text-slate-300', icon: 'Sparkles', iconName: 'Sparkles', color: 'text-slate-700 dark:text-slate-300', bgLight: 'bg-slate-500/10', borderColor: 'border-slate-400/30' },
  { id: 'organizacao_ambiente', name: 'Organização & Ordem', shortName: 'Ordem', colorHex: '#6B7280', badgeBg: 'bg-gray-500/10', badgeText: 'text-gray-600 dark:text-gray-300', icon: 'CheckCircle', iconName: 'CheckCircle', color: 'text-gray-700 dark:text-gray-300', bgLight: 'bg-gray-500/10', borderColor: 'border-gray-400/30' },
];

export const getCategoryById = (id: string): Category => {
  return PERSONAL_DEVELOPMENT_CATEGORIES.find(c => c.id === id) || PERSONAL_DEVELOPMENT_CATEGORIES[0];
};

export const matchCategoryFromLegacyArea = (area: string): Category => {
  return PERSONAL_DEVELOPMENT_CATEGORIES.find(c => c.id === area || c.name.toLowerCase().includes(area.toLowerCase())) || PERSONAL_DEVELOPMENT_CATEGORIES[0];
};
