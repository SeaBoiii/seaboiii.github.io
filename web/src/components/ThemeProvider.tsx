import { DAY_BOOT_SCRIPT } from "@/lib/daily";

// Server-rendered <script> that initializes the theme and today's date before paint.
// The browser may interrupt the fade between the library and the portfolio. That rejects
// the transition's promises, which is expected and should not surface as a page error.
const quietTransitions = `for (const name of ["pageswap", "pagereveal"]) addEventListener(name, ({ viewTransition }) => {
  if (viewTransition) for (const step of ["ready", "finished", "updateCallbackDone"]) viewTransition[step].catch(() => {});
});`;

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
  return <>
    <script dangerouslySetInnerHTML={{ __html: code }} />
    <script dangerouslySetInnerHTML={{ __html: quietTransitions }} />
  </>;
}
