/** One preference, shared by every demo. The attribute is set before first paint. */
export const motionEnabled = () => document.documentElement.dataset.motion !== 'off';

/** Tells running demos that motion was paused, so they can show their result at once. */
export const announcePause = () => document.dispatchEvent(new Event('motion:paused'));
export const onPause = (settle: () => void) => document.addEventListener('motion:paused', settle);
