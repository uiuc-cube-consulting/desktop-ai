// Whether the first-run tour has been seen. Stored per laptop: it's a convenience, so if
// storage is unavailable the tour simply shows again.
const KEY = 'cube.tour.v1.done';

export const tourFlag = {
  get(): boolean {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  },
  set(done: boolean): void {
    try {
      if (done) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable: the tour shows again next time, which is fine */
    }
  },
};

/** Show the tour once, after setup and sign-in, and only to someone who can use the app. */
export function shouldShowTour(s: { done: boolean; signedIn: boolean; hasAccess: boolean }) {
  return !s.done && s.signedIn && s.hasAccess;
}
