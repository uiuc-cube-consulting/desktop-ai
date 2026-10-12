// Small display helpers shared by screens.

/** "just now", "5 min ago", "3 h ago", "Yesterday", "Mar 4", "Mar 4, 2025". */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const s = Math.round((now.getTime() - then.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400 && then.getDate() === now.getDate()) return `${Math.floor(s / 3600)} h ago`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (then.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return then.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

/** "Priya PM" -> "PP"; "pat@cube.test" -> "PA". */
export function initials(nameOrEmail: string): string {
  const name = nameOrEmail.split('@')[0]!.trim();
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export type ErrorKind = 'ollama' | 'network' | 'auth' | 'other';

/**
 * Turn a raw error message into something a consultant can act on. `ollamaDown` comes from
 * the live health check, which disambiguates the browser's generic "Failed to fetch".
 */
export function describeError(
  message: string,
  ollamaDown = false,
): { kind: ErrorKind; title: string; description: string } {
  const m = message.toLowerCase();
  if (ollamaDown || m.includes('ollama') || m.includes('chat failed') || m.includes('11434')) {
    return {
      kind: 'ollama',
      title: 'The local AI isn’t responding',
      description: 'Open the Ollama app on this laptop, then try again. Nothing was sent anywhere.',
    };
  }
  if (m.includes('jwt') || m.includes('not signed in') || m.includes('refresh token')) {
    return {
      kind: 'auth',
      title: 'You’ve been signed out',
      description: 'Sign in again from Settings to keep saving chats.',
    };
  }
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed')) {
    return {
      kind: 'network',
      title: 'Can’t reach CUBE’s database',
      description:
        'Check your internet connection. The model still runs locally, but chats can’t be saved until you reconnect.',
    };
  }
  return { kind: 'other', title: 'Something went wrong', description: message };
}
