import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <p>Aleem’s Novels</p>
          <span>For the worlds we imagine, and the lives we recognise.</span>
        </div>
        <nav aria-label="Footer" className="site-footer-links">
          <Link href="/novel/#new">New releases</Link>
          <Link href="/novel/#series">Series</Link>
          <Link href="/novel/#collection">All novels</Link>
          <Link href="/">Portfolio</Link>
        </nav>
        <p className="site-footer-note">Stories by Aleem Siddique. Reading progress is saved only on this device.</p>
      </div>
    </footer>
  );
}
