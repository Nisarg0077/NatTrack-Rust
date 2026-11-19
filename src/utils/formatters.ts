/**
 * Apple-grade precision number, bandwidth, and timestamp formatters
 */

export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(dm));
  return `${val} ${sizes[i] || 'B'}`;
}

export function formatBitsPerSec(bps: number, decimals: number = 1): { value: string; unit: string } {
  // Convert bits per second to Bytes per second
  const bytesPerSec = bps / 8;
  if (bytesPerSec <= 0) return { value: '0.0', unit: 'B/s' };

  const k = 1024;
  if (bytesPerSec < k) {
    return { value: bytesPerSec.toFixed(0), unit: 'B/s' };
  } else if (bytesPerSec < k * k) {
    return { value: (bytesPerSec / k).toFixed(decimals), unit: 'KB/s' };
  } else if (bytesPerSec < k * k * k) {
    return { value: (bytesPerSec / (k * k)).toFixed(decimals), unit: 'MB/s' };
  } else {
    return { value: (bytesPerSec / (k * k * k)).toFixed(decimals), unit: 'GB/s' };
  }
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat().format(num);
}

export function formatPercentage(part: number, total: number): string {
  if (total <= 0) return '0.0%';
  const p = (part / total) * 100;
  return `${p.toFixed(1)}%`;
}

export function formatHour(hour: number): string {
  const h = hour % 24;
  const period = h >= 12 ? 'PM' : 'AM';
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour}:00 ${period}`;
}
