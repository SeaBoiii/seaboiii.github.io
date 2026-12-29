import Link from "next/link";
import HeaderMyListLink from "./HeaderMyListLink";
import HeaderSearch from "./HeaderSearch";
import ThemeToggle from "./ThemeToggle";

export default function Header({ rightSlot, className = "", showThemeToggle = true }: {
  rightSlot?: React.ReactNode; className?: string; showThemeToggle?: boolean;
}) {
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <header className={`site-header ${className}`}>
      <div className="site-header-inner">
        <Link href="/novel/" className="site-brand" aria-label="Aleem’s Novels, library home">
          <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="8" fill="currentColor" opacity=".14" /><path d="M16 10.5c-2.8-2.4-6.2-2.6-8.5-2.4v13.6c2.6-.2 5.7.3 8.5 2.6 2.8-2.3 5.9-2.8 8.5-2.6V8.1c-2.3-.2-5.7 0-8.5 2.4Zm0 0v13.8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          <span>Aleem’s Novels</span>
        </Link>
        <nav aria-label="Main navigation" className="site-nav">
          <Link href="/novel/#new">New</Link>
          <Link href="/novel/#series">Series</Link>
          <Link href="/novel/#visual-novels">Visual novels</Link>
          <HeaderMyListLink />
          <Link href="/novel/#collection">All novels</Link>
        </nav>
        <div className="site-header-tools">
          <HeaderSearch />
          {/* The portfolio is a separate site build, so this must be a full page load. */}
          <a href="/" className="header-portfolio" aria-label="Portfolio of Aleem Siddique">
            <svg viewBox="0 0 32 32" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="16" cy="16" r="10" /><circle cx="16" cy="16" r="4.6" /></svg>
            <span>Portfolio</span>
          </a>
          <Link href="/novel/#collection" className="header-icon-button header-browse" aria-label="Browse and search all novels">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" strokeLinecap="round" /></svg>
          </Link>
          {rightSlot}
          {showThemeToggle && <ThemeToggle />}
        </div>
      </div>
    </header>
  </>;
}
