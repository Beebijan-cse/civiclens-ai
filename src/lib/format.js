export function formatTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString || '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(isoString) {
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  if (Number.isNaN(diffMs)) return '';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatTimestamp(isoString);
}

export function formatConfidence(confidence) {
  if (confidence === null || confidence === undefined || confidence === '') return '—';
  const numeric = typeof confidence === 'number' ? confidence : Number(confidence);
  if (!Number.isFinite(numeric)) return '—';
  const pct = Math.round(Math.min(1, Math.max(0, numeric)) * 100);
  return `${pct}%`;
}

export function getSeverityStyle(severity) {
  switch (severity) {
    case 'Critical':
      return {
        text: 'text-[#B91C1C]',
        surface: 'bg-[#FEF2F2]',
        border: 'border-[#FECACA]',
        badge: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
        stripe: 'from-[#DC2626] to-[#B91C1C]',
        bar: '#B91C1C',
        priorityRank: 'P1',
      };
    case 'High':
      return {
        text: 'text-[#C2410C]',
        surface: 'bg-[#FFF7ED]',
        border: 'border-[#FED7AA]',
        badge: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
        stripe: 'from-[#EA580C] to-[#C2410C]',
        bar: '#C2410C',
        priorityRank: 'P2',
      };
    case 'Medium':
      return {
        text: 'text-[#A16207]',
        surface: 'bg-[#FEFCE8]',
        border: 'border-[#FEF08A]',
        badge: 'bg-[#FEFCE8] text-[#A16207] border-[#FDE047]',
        stripe: 'from-[#CA8A04] to-[#A16207]',
        bar: '#CA8A04',
        priorityRank: 'P3',
      };
    case 'Low':
      return {
        text: 'text-[#15803D]',
        surface: 'bg-[#F0FDF4]',
        border: 'border-[#BBF7D0]',
        badge: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
        stripe: 'from-[#16A34A] to-[#15803D]',
        bar: '#15803D',
        priorityRank: 'P4',
      };
    default:
      return {
        text: 'text-[#334155]',
        surface: 'bg-[#F8FAFC]',
        border: 'border-[#E2E8F0]',
        badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
        stripe: 'from-[#475569] to-[#334155]',
        bar: '#475569',
        priorityRank: '—',
      };
  }
}

export function getStatusStyle(status) {
  switch (status) {
    case 'Submitted':
      return {
        text: 'text-[#334155]',
        accent: 'text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
      };
    case 'Under Review':
      return {
        text: 'text-[#1D4ED8]',
        accent: 'text-[#1D4ED8]',
        badge: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
      };
    case 'Assigned':
      return {
        text: 'text-[#6D28D9]',
        accent: 'text-[#6D28D9]',
        badge: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
      };
    case 'In Progress':
      return {
        text: 'text-[#C2410C]',
        accent: 'text-[#C2410C]',
        badge: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
      };
    case 'Resolved':
      return {
        text: 'text-[#15803D]',
        accent: 'text-[#15803D]',
        badge: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
      };
    default:
      return {
        text: 'text-[#334155]',
        accent: 'text-[#475569]',
        badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
      };
  }
}
