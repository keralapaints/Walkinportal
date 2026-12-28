import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const [open, setOpen] = useState(false); // mobile drawer
  const [menu, setMenu] = useState(false); // user dropdown
  const loc = useLocation();
  const nav = useNavigate();

  // close drawer / menu whenever the page changes
  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [loc.pathname]);

  const doLogout = () => {
    if (!window.confirm('Log out of the portal?')) return;
    logout();
    nav('/login', { replace: true });
  };

  const isBdm = ['bdm', 'asm'].includes(user.role); // BDM and ASM share the same report pages
  const fieldLabel = user.role === 'asm' ? 'ASM' : 'BDM';

  const links = isBdm ? [
    { to: '/bdm-report', label: `${fieldLabel} Report`, icon: 'briefcase' },
    { to: '/account', label: 'My Account', icon: 'user' },
  ] : [
    { to: '/', label: 'Dashboard', icon: 'chart', end: true },
    { to: '/new', label: 'New Walk-in', icon: 'plus' },
    { to: '/walkins', label: 'Walk-in Register', icon: 'list' },
    ...(user.reportEnabled ? [{ to: '/my-report', label: 'Daily Report', icon: 'clipboard' }] : []),
    ...(isAdmin
      ? [
          { to: '/comparison', label: 'Outlet Comparison', icon: 'grid' },
          { section: 'Activity reports' },
          { to: '/reports', label: 'Activity Reports', icon: 'clipboard' },
          { to: '/leads', label: 'Assign Leads', icon: 'phone' },
                 { to: '/bdm-reports', label: 'BDM / ASM Reports', icon: 'briefcase' },
          { section: 'Settings' },
          { to: '/outlets', label: 'Outlets', icon: 'store' },
          { to: '/sources', label: 'Walk-in Sources', icon: 'tag' },
          { to: '/users', label: 'Users', icon: 'users' },
        ]
      : []),
    { to: '/account', label: 'My Account', icon: 'user' },
  ];

  const title = links.find((l) => l.to && (l.end ? loc.pathname === l.to : loc.pathname.startsWith(l.to)))?.label;
  const subtitle = isAdmin ? 'Admin · All outlets' : isBdm ? (user.role === 'asm' ? 'Area Sales Manager' : 'Business Development') : user.outlet?.name;

  return (
    <div className="shell">
      <div className="bg-orbs"><span /><span /><span /></div>

      {/* ---------- Sidebar (desktop) / drawer (mobile) ---------- */}
      <aside className={`sidebar glass ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">W</div>
          <div className="grow">
            <div className="brand-title">Walk-in Tracker</div>
            <div className="brand-sub">{subtitle}</div>
          </div>
          <button className="icon-btn mobile-only" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="x" /></button>
        </div>
        <nav>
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
            <div className="grow">
              <div className="me-name">{user.name}</div>
           <div className="me-role">{isAdmin ? 'Administrator' : isBdm ? fieldLabel : 'Outlet staff'}</div>
            </div>
          </div>
          <button className="btn logout-btn block" onClick={doLogout}><Icon name="logout" /> Logout</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <main className="main">
        {/* ---------- Top bar ---------- */}
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setOpen(true)} aria-label="Menu"><Icon name="menu" /></button>
          <div className="topbar-title">
            <div>{title}</div>
            <div className="topbar-sub mobile-only-text">{subtitle}</div>
          </div>
             {!isBdm && loc.pathname !== '/new' && (
            <NavLink to="/new" className="btn primary sm add-btn"><Icon name="plus" /><span>Add walk-in</span></NavLink>
          )}

          <div className="user-menu">
            <button className="avatar-btn" onClick={() => setMenu((m) => !m)} aria-label="Account menu">
              <span className="avatar sm">{user.name?.[0]}</span>
            </button>
            {menu && (
              <>
                <div className="menu-scrim" onClick={() => setMenu(false)} />
                <div className="dropdown glass">
                  <div className="dropdown-head">
                    <b>{user.name}</b>
                    <span className="muted small">{user.email}</span>
                    <span className="muted small">{subtitle}</span>
                  </div>
                  <NavLink to="/account" className="dropdown-item"><Icon name="user" /> My account</NavLink>
                  <button className="dropdown-item danger" onClick={doLogout}><Icon name="logout" /> Logout</button>
                </div>
              </>
            )}
          </div>
        </header>

        <div className="content">
          <Outlet />
        </div>
      </main>

      {/* ---------- Bottom navigation (mobile only) ---------- */}
      {isBdm ? (
        <nav className="bottom-nav">
                <NavLink to="/bdm-report" className="bn-item"><Icon name="briefcase" /><span>{fieldLabel} Report</span></NavLink>
          <NavLink to="/account" className="bn-item"><Icon name="user" /><span>Account</span></NavLink>
          <button className="bn-item" onClick={() => setOpen(true)}><Icon name="menu" /><span>More</span></button>
        </nav>
      ) : (
      <nav className="bottom-nav">
        <NavLink to="/" end className="bn-item"><Icon name="chart" /><span>Dashboard</span></NavLink>
        <NavLink to="/walkins" className="bn-item"><Icon name="list" /><span>Register</span></NavLink>
        <NavLink to="/new" className="bn-item bn-add" aria-label="New walk-in"><Icon name="plus" size={24} /></NavLink>
        {isAdmin ? (
          <NavLink to="/comparison" className="bn-item"><Icon name="grid" /><span>Compare</span></NavLink>
        ) : user.reportEnabled ? (
          <NavLink to="/my-report" className="bn-item"><Icon name="clipboard" /><span>Report</span></NavLink>
        ) : (
          <NavLink to="/account" className="bn-item"><Icon name="user" /><span>Account</span></NavLink>
        )}
        <button className="bn-item" onClick={() => setOpen(true)}><Icon name="menu" /><span>More</span></button>
      </nav>
      )}
    </div>
  );
}
