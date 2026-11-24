import { studies, studyPath, type StudyWorld } from '../data/studies';

/** The still is the first frame. Attach one native decoder on the first motion input. */
export function createStudyPlayer(frame: HTMLElement) {
  const image = frame.querySelector('img')!;
  const video = frame.querySelector('video')!;
  const connection = (navigator as Navigator & {
    connection?: EventTarget & { saveData?: boolean };
  }).connection;
  const unavailable = new Set<StudyWorld>();
  let selected = studies[0] as typeof studies[number];
  let requested: StudyWorld = selected.world;
  let incoming: HTMLImageElement | undefined;
  let dissolve: Animation | undefined;
  let visible = false;
  let position = 0;
  let preview = false;
  let interacted = false;
  let attached: StudyWorld | undefined;

  const isVisible = () => visible && !document.hidden && document.documentElement.dataset.modal !== 'open';
  const motionEnabled = () => document.documentElement.dataset.motion === 'on' && !connection?.saveData;
  const release = () => {
    video.pause();
    frame.dataset.videoVisible = 'false';
    if (attached) {
      attached = undefined;
      video.removeAttribute('src');
      video.load();
    }
  };

  function present() {
    if (selected.world !== requested || !isVisible() || !motionEnabled() || !attached || video.readyState < 2) return;
    if (preview) {
      frame.dataset.videoVisible = 'true';
      return;
    }
    if (video.seeking) return;
    const end = Math.max(0, video.duration - 1 / 24);
    const time = Math.round(position * end * 24) / 24;
    if (Number.isFinite(time) && Math.abs(video.currentTime - time) > 1 / 48) {
      video.currentTime = time;
    } else {
      frame.dataset.videoVisible = 'true';
    }
  }

  function sync() {
    if (!motionEnabled()) { preview = false; release(); return; }
    if (!isVisible()) { video.pause(); return; }
    if (selected.world !== requested || !interacted || unavailable.has(selected.world)) return;
    if (attached !== selected.world) {
      attached = selected.world;
      frame.dataset.videoVisible = 'false';
      video.preload = 'auto';
      const size = matchMedia('(max-width: 700px)').matches ? '-small' : '';
      video.src = studyPath + selected.file + size + '.mp4';
    }
    if (preview && video.paused && !video.ended) {
      video.play().catch(() => {
        // Autoplay may be denied. Keep a usable still or seek a representative frame.
        if (preview && isVisible() && video.paused) { preview = false; position = .5; present(); }
      });
    } else present();
  }

  video.addEventListener('loadeddata', present);
  video.addEventListener('seeked', () => {
    if (attached === requested && isVisible() && motionEnabled() && video.readyState >= 2) frame.dataset.videoVisible = 'true';
    present();
  });
  video.addEventListener('error', () => {
    if (!attached || !video.error) return;
    unavailable.add(attached);
    release();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(frame);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('portfolio:modal', sync);
  window.addEventListener('portfolio:motion', sync);
  connection?.addEventListener?.('change', sync);

  // Decode the incoming still over the frozen outgoing frame. Fast reversals
  // invalidate the pending swap before it can show a stale subject.
  async function choose(world: StudyWorld) {
    requested = world;
    dissolve?.cancel();
    incoming?.remove();
    incoming = undefined;
    video.pause();
    if (world === selected.world) return;
    const next = studies.find(item => item.world === world)!;
    const path = studyPath + next.file;
    const poster = new Image();
    incoming = poster;
    poster.alt = '';
    poster.sizes = image.sizes;
    poster.srcset = path + '-small.webp 560w, ' + path + '.webp 960w';
    poster.src = path + '.webp';
    try { await poster.decode(); } catch { /* The video may still be available. */ }
    if (incoming !== poster) return;
    if (poster.naturalWidth && isVisible() && motionEnabled() && poster.animate) {
      frame.append(poster);
      dissolve = poster.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'both' });
      await dissolve.finished.catch(() => {});
      if (incoming !== poster) return;
    }
    release();
    selected = next;
    image.srcset = poster.srcset;
    image.src = poster.src;
    image.alt = next.alt;
    frame.dataset.study = next.file;
    poster.remove();
    incoming = undefined;
    dissolve = undefined;
    sync();
  }

  return (world: StudyWorld, progress: number, manual: boolean, replay = false) => {
    if (world !== requested) void choose(world);
    if (replay && attached && video.readyState > 0) video.currentTime = 0;
    if (!manual && preview) video.pause();
    preview = manual;
    position = progress;
    interacted ||= manual || progress > 0 || world !== 'lens';
    sync();
  };
}
