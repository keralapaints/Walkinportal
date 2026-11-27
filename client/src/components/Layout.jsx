import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();

  const links = [
    { to: '/', label: 'Dashboard', icon: 'chart', end: true },
    { to: '/new', label: 'New Walk-in', icon: 'plus' },
    { to: '/walkins', label: 'Walk-in Register', icon: 'list' },
    ...(isAdmin
      ? [
          { to: '/comparison', label: 'Outlet Comparison', icon: 'grid' },
          { section: 'Settings' },
          { to: '/outlets', label: 'Outlets', icon: 'store' },
          { to: '/sources', label: 'Walk-in Sources', icon: 'tag' },
          { to: '/users', label: 'Users', icon: 'users' },
        ]
      : []),
    { to: '/account', label: 'My Account', icon: 'user' },
  ];

  return (
    <div className="shell">
      <div className="bg-orbs"><span /><span /><span /></div>
      <aside className={`sidebar glass ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">W</div>
          <div>
            <div className="brand-title">Walk-in Tracker</div>
            <div className="brand-sub">{isAdmin ? 'Admin · All outlets' : user.outlet?.name}</div>
          </div>
        </div>
        <nav onClick={() => setOpen(false)}>
          {links.map((l, i) =>
            l.section ? (
              <div className="nav-section" key={i}>{l.section}</div>
            ) : (
              <NavLink key={l.to} to={l.to} end={l.end} className="nav-link">
                <Icon name={l.icon} /> {l.label}
              </NavLink>
            )
          )}
        </nav>
        <div className="sidebar-foot">
          <div className="me">
            <div className="avatar">{user.name?.[0]}</div>
            <div>
              <div className="me-name">{user.name}</div>
              <div className="me-role">{isAdmin ? 'Administrator' : 'Outlet staff'}</div>
            </div>
          </div>
          <button className="btn ghost sm" onClick={logout}><Icon name="logout" /> Logout</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setOpen(true)} aria-label="Menu"><Icon name="menu" /></button>
          <div className="topbar-title">{links.find((l) => l.to && (l.end ? loc.pathname === l.to : loc.pathname.startsWith(l.to)))?.label}</div>
          {loc.pathname !== '/new' && (
            <NavLink to="/new" className="btn primary sm"><Icon name="plus" /> Add walk-in</NavLink>
          )}
        </header>
        <div className="content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
