import React from 'react';

export interface ModernTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  count?: number;
}

interface ModernTabsProps<T extends string> {
  tabs: ModernTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  variant?: 'segmented' | 'underline';
  fullWidthMobile?: boolean;
  size?: 'sm' | 'md';
}

export default function ModernTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = 'Abas',
  variant = 'segmented',
  fullWidthMobile = true,
  size = 'md',
}: ModernTabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative flex items-center gap-1 sm:gap-2 ${
                size === 'sm'
                  ? 'px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs min-h-[34px] sm:min-h-[38px]'
                  : 'px-2.5 sm:px-4 py-1.5 sm:py-2.5 text-xs sm:text-sm min-h-[36px] sm:min-h-[42px]'
              } font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer`}
              style={{
                color: isActive ? 'var(--ink-primary)' : 'var(--ink-muted)',
              }}
            >
              {Icon && (
                <Icon
                  size={size === 'sm' ? 14 : 15}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  className="shrink-0 transition-transform duration-150"
                />
              )}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className="font-data text-[11px] font-medium"
                  style={{ color: isActive ? 'var(--ink-secondary)' : 'var(--ink-muted)' }}
                >
                  {tab.count}
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full transition-all duration-200"
                style={{
                  backgroundColor: 'var(--ink-primary)',
                  opacity: isActive ? 1 : 0,
                  transform: isActive ? 'scaleX(1)' : 'scaleX(0.4)',
                }}
              />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`modern-tabs-rail flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-xl sm:rounded-2xl overflow-x-auto no-scrollbar ${
        fullWidthMobile ? 'w-full sm:w-fit' : 'w-fit'
      }`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`modern-tab-btn relative flex items-center justify-center gap-1 sm:gap-1.5 ${
              size === 'sm'
                ? 'px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs min-h-[30px] sm:min-h-[34px]'
                : 'px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs min-h-[32px] sm:min-h-[38px]'
            } font-semibold rounded-lg sm:rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
              fullWidthMobile ? 'flex-1 sm:flex-initial' : ''
            } ${isActive ? 'modern-tab-btn-active' : ''}`}
          >
            {Icon && (
              <Icon
                size={13}
                strokeWidth={isActive ? 2.25 : 1.75}
                className="shrink-0"
              />
            )}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className="font-data text-[11px] font-medium opacity-75"
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
