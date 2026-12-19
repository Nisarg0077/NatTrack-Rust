import React from 'react';
import { ShieldCheck, Bell, CheckCircle2 } from 'lucide-react';
import { TauriClient } from '../../services/tauri';
import type { AndroidPermissionsStatus } from '../../types/telemetry';

export interface MaterialPermissionModalProps {
  isOpen: boolean;
  permissions: AndroidPermissionsStatus | null;
  onRefresh: () => void;
  onDismiss: () => void;
}

export const MaterialPermissionModal: React.FC<MaterialPermissionModalProps> = ({
  isOpen,
  permissions,
  onRefresh,
  onDismiss,
}) => {
  if (!isOpen || !permissions) return null;
  if (permissions.usageStats && permissions.notifications) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div
        className="w-full max-w-sm rounded-[28px] p-5 space-y-4 shadow-2xl m3-tab-enter"
        style={{
          backgroundColor: 'var(--m3-surface-container-high)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <div>
          <h2 className="text-lg font-bold">Permissions Needed</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Grant these permissions so NetTrack can monitor all apps in the background and show live
            telemetry in your notification panel.
          </p>
        </div>

        <div className="space-y-2.5">
          {/* Usage Access */}
          <div
            className="p-3 rounded-[18px] flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <ShieldCheck size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--m3-primary)' }} />
              <div className="min-w-0">
                <div className="text-xs font-bold">App Usage Access</div>
                <div className="text-[11px] opacity-75">Track other apps on Android 10+</div>
              </div>
            </div>
            {permissions.usageStats ? (
              <CheckCircle2 size={18} style={{ color: 'var(--m3-success)' }} />
            ) : (
              <button
                type="button"
                onClick={() => TauriClient.requestAndroidUsageAccess()}
                className="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 m3-pressable cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                Grant
              </button>
            )}
          </div>

          {/* Notifications */}
          <div
            className="p-3 rounded-[18px] flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--m3-primary)' }} />
              <div className="min-w-0">
                <div className="text-xs font-bold">Notifications</div>
                <div className="text-[11px] opacity-75">Live speed panel &amp; quota alerts</div>
              </div>
            </div>
            {permissions.notifications ? (
              <CheckCircle2 size={18} style={{ color: 'var(--m3-success)' }} />
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await TauriClient.requestAndroidNotificationPermission();
                  onRefresh();
                }}
                className="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 m3-pressable cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-primary)',
                  color: 'var(--m3-on-primary)',
                }}
              >
                Allow
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-full text-xs font-semibold m3-pressable cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-secondary-container)',
              color: 'var(--m3-on-secondary-container)',
            }}
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
};
