import React, { useEffect, useState } from 'react';
import { TauriClient } from '../../services/tauri';

const iconMemoryCache = new Map<string, string | null>();

export interface AppIconProps {
  packageName: string;
  appName: string;
  initialIcon?: string | null;
  className?: string;
  fallbackColor?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  packageName,
  appName,
  initialIcon,
  className = 'w-9 h-9 rounded-lg',
  fallbackColor,
}) => {
  const [iconBase64, setIconBase64] = useState<string | null>(() => {
    if (initialIcon) return initialIcon;
    return iconMemoryCache.get(packageName) ?? null;
  });

  useEffect(() => {
    if (initialIcon) {
      setIconBase64(initialIcon);
      return;
    }
    if (iconMemoryCache.has(packageName)) {
      setIconBase64(iconMemoryCache.get(packageName) ?? null);
      return;
    }

    let cancelled = false;
    TauriClient.getAppIcon(packageName).then((res) => {
      iconMemoryCache.set(packageName, res);
      if (!cancelled && res) {
        setIconBase64(res);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [packageName, initialIcon]);

  return (
    <div
      className={`flex items-center justify-center font-semibold shrink-0 overflow-hidden ${className}`}
    >
      {iconBase64 ? (
        <img
          src={`data:image/png;base64,${iconBase64}`}
          alt={appName}
          className="w-full h-full object-cover"
        />
      ) : (
        <span style={fallbackColor ? { color: fallbackColor } : undefined}>
          {appName.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
};
