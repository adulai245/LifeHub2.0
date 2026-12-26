import React from 'react';
import {
  Activity, Brain, BookOpen, Flame, Briefcase, Wallet, Heart, Compass, Sparkles, CheckCircle
} from 'lucide-react';
import { Category, getCategoryById } from '../lib/categories';

export const getCategoryIcon = (iconName?: string) => {
  switch (iconName) {
    case 'Activity': return Activity;
    case 'Brain': return Brain;
    case 'BookOpen': return BookOpen;
    case 'Flame': return Flame;
    case 'Briefcase': return Briefcase;
    case 'Wallet': return Wallet;
    case 'Heart': return Heart;
    case 'Compass': return Compass;
    case 'Sparkles': return Sparkles;
    case 'CheckCircle': return CheckCircle;
    default: return Activity;
  }
};

export default function CategoryBadge({
  category,
  categoryId,
  size = 'sm'
}: {
  category?: Category;
  categoryId?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const cat = category || (categoryId ? getCategoryById(categoryId) : null);
  if (!cat) return null;

  return (
    <span
      className={`inline-flex items-center font-medium whitespace-nowrap ${
        size === 'xs' ? 'text-[11px]' : size === 'sm' ? 'text-xs' : 'text-xs'
      }`}
      style={{ color: 'var(--ink-muted)' }}
    >
      {cat.shortName || cat.name}
    </span>
  );
}
