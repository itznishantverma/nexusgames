import { Gamepad2 } from 'lucide-react';

export default function Header() {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="header-brand">
          <Gamepad2 size={32} strokeWidth={1.5} className="header-logo-icon" />
          <span className="header-logo-text">
            <span className="header-logo-main">NEXUS</span>
            <span className="header-logo-accent">GAMES</span>
          </span>
        </div>
        <nav className="header-nav">
          <a href="#" className="header-link active">Store</a>
          <a href="#" className="header-link">Library</a>
          <a href="#" className="header-link">Community</a>
          <a href="#" className="header-link">News</a>
        </nav>
      </div>
    </header>
  );
}
