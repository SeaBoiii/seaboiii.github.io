import { DAY_BOOT_SCRIPT } from "@/lib/daily";

// Server-rendered <script> that initializes the theme and today's date before paint.
export function ThemeBootScript() {
  const code = `
(function () {
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (e) {}
  ${DAY_BOOT_SCRIPT}
})();
`.trim();
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
