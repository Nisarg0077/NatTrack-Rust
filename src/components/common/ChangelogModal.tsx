import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Tag } from 'lucide-react';
import { APP_CHANGELOG } from '../../utils/changelog';
import { WinUIButton } from '../../ui/windows/WinUIComponents';

export interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVersion: string;
  variant: 'windows' | 'android';
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  isOpen,
  onClose,
  currentVersion,
  variant,
}) => {
  const normalizedCurrent = currentVersion.replace(/^v/i, '');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalContent =
    variant === 'android' ? (
      <div
        className="m3-overlay-enter fixed inset-0 z-[100] flex items-center justify-center p-4"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.50)',
          backdropFilter: 'blur(5px)',
          WebkitBackdropFilter: 'blur(5px)',
        }}
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="What's New and Changelog"
          className="m3-modal-enter w-full max-w-md max-h-[82vh] flex flex-col rounded-[28px] overflow-hidden border shadow-2xl"
          style={{
            backgroundColor: 'var(--m3-surface-container-high)',
            color: 'var(--m3-on-surface)',
            borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 45%, transparent)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Expressive M3 Modal Header */}
          <div
            className="px-5 pt-5 pb-4 flex items-center justify-between gap-3 border-b shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--m3-primary-container) 28%, var(--m3-surface-container-high))',
              borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-[16px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-on-primary-container)',
                }}
              >
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold leading-tight truncate">
                  What&apos;s New
                </h2>
                <p
                  className="text-[11.5px] font-medium truncate mt-0.5"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                >
                  Installed v{normalizedCurrent} • {APP_CHANGELOG.length} releases
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center m3-pressable cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--m3-surface-container-highest)',
                color: 'var(--m3-on-surface-variant)',
              }}
              aria-label="Close changelog"
            >
              <X size={16} />
            </button>
          </div>

          {/* Scrollable Release Cards */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
            {APP_CHANGELOG.map((entry, idx) => {
              const isCurrent = entry.version === normalizedCurrent;
              return (
                <div
                  key={entry.version}
                  className="p-4 rounded-[22px] space-y-2.5"
                  style={{
                    backgroundColor: isCurrent
                      ? 'color-mix(in srgb, var(--m3-primary-container) 32%, var(--m3-surface-container-low))'
                      : 'var(--m3-surface-container-low)',
                    border: isCurrent
                      ? '1px solid color-mix(in srgb, var(--m3-primary) 42%, transparent)'
                      : '1px solid color-mix(in srgb, var(--m3-outline-variant) 30%, transparent)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold"
                        style={{
                          backgroundColor: isCurrent
                            ? 'var(--m3-primary-container)'
                            : 'var(--m3-surface-container-highest)',
                          color: isCurrent
                            ? 'var(--m3-on-primary-container)'
                            : 'var(--m3-on-surface)',
                        }}
                      >
                        <Tag size={10} />
                        {entry.tag}
                      </span>
                      {isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--m3-primary)',
                            color: 'var(--m3-on-primary)',
                          }}
                        >
                          Current
                        </span>
                      )}
                      {idx === 0 && !isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--m3-secondary-container)',
                            color: 'var(--m3-on-secondary-container)',
                          }}
                        >
                          Latest
                        </span>
                      )}
                    </div>
                    {entry.date && (
                      <span
                        className="text-[10.5px] font-mono"
                        style={{ color: 'var(--m3-on-surface-variant)' }}
                      >
                        {entry.date}
                      </span>
                    )}
                  </div>

                  <div className="text-[13px] font-bold leading-snug">{entry.title}</div>

                  <ul
                    className="space-y-1.5 text-[12px] leading-relaxed"
                    style={{ color: 'var(--m3-on-surface-variant)' }}
                  >
                    {entry.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: 'var(--m3-primary)' }}
                          aria-hidden="true"
                        />
                        <span>
                          {item.label && (
                            <strong style={{ color: 'var(--m3-on-surface)' }}>
                              {item.label}:{' '}
                            </strong>
                          )}
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Expressive Modal Footer */}
          <div
            className="px-5 py-3.5 border-t flex justify-end shrink-0"
            style={{
              backgroundColor: 'var(--m3-surface-container)',
              borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 32%, transparent)',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-full text-sm font-bold m3-pressable cursor-pointer"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              Done
            </button>
          </div>
        </div>
      </div>
    ) : (
      <div
        className="winui-overlay-enter fixed inset-0 z-[100] flex items-center justify-center p-4"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.34)',
          backdropFilter: 'blur(3px)',
          WebkitBackdropFilter: 'blur(3px)',
        }}
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="What's New and Changelog"
          className="winui-dialog-enter w-full max-w-lg max-h-[84vh] flex flex-col rounded-2xl border border-[var(--win-stroke-strong)] overflow-hidden"
          style={{
            backgroundColor: 'var(--win-glass-dialog)',
            backdropFilter: 'var(--win-glass-pill-filter)',
            WebkitBackdropFilter: 'var(--win-glass-pill-filter)',
            boxShadow: 'var(--win-shadow-dialog)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* WinUI 3 ContentDialog Header */}
          <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-[var(--win-stroke)] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--win-accent) 18%, transparent)',
                  color: 'var(--win-accent)',
                }}
              >
                <Sparkles size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold leading-tight text-[var(--win-text-primary)] truncate">
                  What&apos;s New
                </h2>
                <p className="text-[12px] text-[var(--win-text-secondary)] truncate mt-0.5">
                  Installed v{normalizedCurrent} • {APP_CHANGELOG.length} releases
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-[8px] flex items-center justify-center hover:bg-[var(--win-subtle-hover)] text-[var(--win-text-secondary)] transition-colors cursor-pointer shrink-0"
              aria-label="Close changelog"
            >
              <X size={15} />
            </button>
          </div>

          {/* Scrollable Release Cards */}
          <div className="px-6 py-4 space-y-3 overflow-y-auto flex-1 min-h-0">
            {APP_CHANGELOG.map((entry, idx) => {
              const isCurrent = entry.version === normalizedCurrent;
              return (
                <div
                  key={entry.version}
                  className="p-4 rounded-[12px] border space-y-2.5"
                  style={{
                    backgroundColor: isCurrent
                      ? 'color-mix(in srgb, var(--win-accent) 10%, var(--win-subtle))'
                      : 'var(--win-subtle)',
                    borderColor: isCurrent
                      ? 'color-mix(in srgb, var(--win-accent) 42%, transparent)'
                      : 'var(--win-stroke)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold"
                        style={{
                          backgroundColor: isCurrent
                            ? 'color-mix(in srgb, var(--win-accent) 20%, transparent)'
                            : 'var(--win-subtle-hover)',
                          color: isCurrent ? 'var(--win-accent)' : 'var(--win-text-primary)',
                        }}
                      >
                        <Tag size={10} />
                        {entry.tag}
                      </span>
                      {isCurrent && (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--win-accent)',
                            color: 'var(--win-on-accent)',
                          }}
                        >
                          Current
                        </span>
                      )}
                      {idx === 0 && !isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--win-subtle-hover)] text-[var(--win-text-primary)] border border-[var(--win-stroke)]">
                          Latest
                        </span>
                      )}
                    </div>
                    {entry.date && (
                      <span className="text-[11px] font-mono text-[var(--win-text-tertiary)]">
                        {entry.date}
                      </span>
                    )}
                  </div>

                  <div className="text-[13.5px] font-semibold text-[var(--win-text-primary)] leading-snug">
                    {entry.title}
                  </div>

                  <ul className="space-y-1.5 text-[12px] leading-relaxed text-[var(--win-text-secondary)]">
                    {entry.items.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: 'var(--win-accent)' }}
                          aria-hidden="true"
                        />
                        <span>
                          {item.label && (
                            <strong className="text-[var(--win-text-primary)]">
                              {item.label}:{' '}
                            </strong>
                          )}
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* WinUI 3 ContentDialog Footer */}
          <div className="px-6 py-3.5 bg-[var(--win-subtle)] border-t border-[var(--win-stroke)] flex justify-end shrink-0">
            <WinUIButton variant="accent" onClick={onClose} className="min-w-[92px]">
              Close
            </WinUIButton>
          </div>
        </div>
      </div>
    );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
