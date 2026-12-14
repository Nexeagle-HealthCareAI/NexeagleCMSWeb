import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { WifiOff, RefreshCw, LogOut, Download, X, Search, Menu as MenuIcon, UserCircle, Home, Building2, CreditCard, MessageSquare } from 'lucide-react';
import Sidebar from './Sidebar';
import { useBadgeCounts } from './nav/navHelpers';
import UserAvatar from './UserAvatar';
import CommandPalette from './CommandPalette';
import { visibleGroups, isItemActive, groupOfPath, allItems } from './nav/navConfig';
import { useSupportStore } from '../store/useSupportStore';
import { useAuthStore } from '../store/useAuthStore';
import { useCountsStore } from '../store/useCountsStore';
import { Toaster } from 'sonner';
import { syncManager } from '../utils/syncManager';
import './Layout.css';

interface BeforeInstallPromptEvent extends Event {
    readonly platforms: Array<string>;
    readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    prompt(): Promise<void>;
}

const PHONE_MAX = 768;      // below this: phone header + bottom tabs, no side menu
const NARROW_MAX = 1100;    // below this the side menu starts folded to icons
const MENU_PREF_KEY = 'ne_menu_pref';

const readMenuPref = (): 'collapsed' | 'expanded' | null => {
    try {
        const v = localStorage.getItem(MENU_PREF_KEY);
        return v === 'collapsed' || v === 'expanded' ? v : null;
    } catch { return null; }
};

const isTyping = (el: EventTarget | null) => {
    const t = el as HTMLElement | null;
    return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
};

const Layout: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const logout = useAuthStore((s) => s.logout);
    const user = useAuthStore((s) => s.user);
    const permissions = useAuthStore((s) => s.permissions) || [];
    const [width, setWidth] = useState(window.innerWidth);
    const [menuPref, setMenuPref] = useState(readMenuPref);
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [pendingCount, setPendingCount] = useState(() => syncManager.getQueue().length);
    const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing'>('idle');
    const [sheetOpen, setSheetOpen] = useState(false);
    const [isProfileOpen, setProfileOpen] = useState(false);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const badges = useBadgeCounts();
    const ddLate = useCountsStore(s => s.ddLate);
    const waUrgent = useCountsStore(s => s.waUrgent);
    const socialUrgent = useCountsStore(s => s.socialUrgent);
    const googleUrgent = useCountsStore(s => s.googleUrgent);

    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [showInstallPrompt, setShowInstallPrompt] = useState(false);
    const isStandalone = React.useMemo(() => window.matchMedia('(display-mode: standalone)').matches, []);

    const isPhone = width <= PHONE_MAX;
    const collapsed = menuPref ? menuPref === 'collapsed' : width <= NARROW_MAX;

    const toggleMenu = useCallback(() => {
        const next = collapsed ? 'expanded' : 'collapsed';
        setMenuPref(next);
        try { localStorage.setItem(MENU_PREF_KEY, next); } catch { /* private window */ }
    }, [collapsed]);

    // Close the profile dropdown on any outside click.
    useEffect(() => {
        if (!isProfileOpen) return;
        const close = () => setProfileOpen(false);
        window.addEventListener('click', close);
        return () => window.removeEventListener('click', close);
    }, [isProfileOpen]);

    // Ctrl/Cmd+K opens search anywhere; "[" folds the side menu when not typing.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setPaletteOpen(true);
            } else if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target) && !isPhone) {
                toggleMenu();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [toggleMenu, isPhone]);

    // PWA install prompt.
    useEffect(() => {
        const handleBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
            setShowInstallPrompt(true);
        };
        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    }, []);

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        setShowInstallPrompt(false);
    };

    useEffect(() => {
        const handleResize = () => setWidth(window.innerWidth);
        // Replaying the offline queue is owned by syncManager's own 'online' listener; calling
        // sync() here too used to replay every queued mutation twice on a slow reconnect.
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        const handleQueueUpdate = (e: Event) => setPendingCount((e as CustomEvent).detail.count);
        const handleSyncStatus = (e: Event) => setSyncStatus((e as CustomEvent).detail.status);

        window.addEventListener('resize', handleResize);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        window.addEventListener('sync-queue-updated', handleQueueUpdate);
        window.addEventListener('sync-status', handleSyncStatus);
        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            window.removeEventListener('sync-queue-updated', handleQueueUpdate);
            window.removeEventListener('sync-status', handleSyncStatus);
        };
    }, []);

    // Live support: only agents (live-support.view) connect; the hub refuses everyone else. The
    // connection is closed again on logout or if the permission is removed.
    const initSupport = useSupportStore(state => state.initConnection);
    const stopSupport = useSupportStore(state => state.disconnect);
    const resetUnread = useSupportStore(state => state.resetUnread);
    const isSupportAgent = permissions.includes('live-support.view');
    useEffect(() => {
        if (!isSupportAgent) return;
        initSupport();
        return () => stopSupport();
    }, [isSupportAgent, initSupport, stopSupport]);

    // Waiting payment approvals for the menu badge: on load, then every minute.
    const canSeeMoney = permissions.includes('subscriptions.view');
    const refreshApprovals = useCountsStore(s => s.refreshApprovals);
    useEffect(() => {
        if (!canSeeMoney) return;
        void refreshApprovals();
        const id = window.setInterval(() => { void refreshApprovals(); }, 60_000);
        return () => window.clearInterval(id);
    }, [canSeeMoney, refreshApprovals]);

    // Doctor Dekho work waiting, for Work today's count in the menu: on load, then every minute.
    const canSeeDD = permissions.includes('unclaimed.view');
    const refreshDoctorDekho = useCountsStore(s => s.refreshDoctorDekho);
    useEffect(() => {
        if (!canSeeDD) return;
        void refreshDoctorDekho();
        const id = window.setInterval(() => { void refreshDoctorDekho(); }, 60_000);
        return () => window.clearInterval(id);
    }, [canSeeDD, refreshDoctorDekho]);

    // WhatsApp chats waiting for a person, for the WhatsApp count in the menu: on load, then every minute.
    const canSeeWa = permissions.includes('whatsapp.view');
    const refreshWhatsApp = useCountsStore(s => s.refreshWhatsApp);
    useEffect(() => {
        if (!canSeeWa) return;
        void refreshWhatsApp();
        const id = window.setInterval(() => { void refreshWhatsApp(); }, 60_000);
        return () => window.clearInterval(id);
    }, [canSeeWa, refreshWhatsApp]);
    const canSeeSocial = permissions.includes('social.view');
    const refreshSocial = useCountsStore(s => s.refreshSocial);
    useEffect(() => {
        if (!canSeeSocial) return;
        void refreshSocial();
        const id = window.setInterval(() => { void refreshSocial(); }, 60_000);
        return () => window.clearInterval(id);
    }, [canSeeSocial, refreshSocial]);
    const canSeeGoogle = permissions.includes('google.view');
    const refreshGoogle = useCountsStore(s => s.refreshGoogle);
    useEffect(() => {
        if (!canSeeGoogle) return;
        void refreshGoogle();
        const id = window.setInterval(() => { void refreshGoogle(); }, 60_000);
        return () => window.clearInterval(id);
    }, [canSeeGoogle, refreshGoogle]);

    // Refresh the current user's permissions on app load so route/menu gating stays current.
    useEffect(() => { void useAuthStore.getState().fetchMe(); }, []);

    // Hot-lead alerts used to be raised here. They went with the Leads & CRM page (November 2026):
    // an alert about a lead nobody can open in the CMS only interrupts.

    const groups = visibleGroups(permissions);
    const items = allItems(permissions);
    const current = items.find(i => isItemActive(i, location.pathname));
    const currentGroup = groupOfPath(location.pathname, permissions);

    // Phone tab bar: Today, the first customer list, payments, chat — each only if allowed — then Menu.
    const firstCustomers = groups.find(g => g.key === 'customers')?.items[0];
    const tabs = [
        { key: 'today', label: 'Today', to: '/', icon: Home, count: badges.today, on: location.pathname === '/' },
        firstCustomers && { key: 'customers', label: 'Customers', to: firstCustomers.to, icon: Building2, count: 0, on: currentGroup === 'customers' },
        canSeeMoney && { key: 'money', label: 'Billing', to: '/approvals', icon: CreditCard, count: badges.approvals, on: currentGroup === 'money' },
        isSupportAgent && { key: 'chat', label: 'Chat', to: '/support', icon: MessageSquare, count: badges.chat, on: currentGroup === 'support' },
    ].filter(Boolean) as { key: string; label: string; to: string; icon: typeof Home; count: number; on: boolean }[];
    const menuTabOn = sheetOpen || (!tabs.some(t => t.on));

    return (
        <div className={`app-layout ${isPhone ? 'is-phone' : ''}`}>
            <Toaster position="top-right" richColors />
            {!isPhone && <Sidebar collapsed={collapsed} onToggle={toggleMenu} />}

            <div className="content-wrapper">
                {!isPhone ? (
                    <header className="ne-topbar">
                        <button type="button" className="ne-search" onClick={() => setPaletteOpen(true)} aria-label="Search or jump to anything (Ctrl K)">
                            <Search size={18} aria-hidden="true" />
                            <span className="ne-search-text">Search or jump to anything</span>
                            <kbd>Ctrl K</kbd>
                        </button>
                    </header>
                ) : (
                    <header className="ne-phonebar">
                        <img src="/Logo.png" alt="NexEagle" className="ne-phonebar-logo" />
                        <span className="ne-phonebar-title">{current?.label || 'NexEagle'}</span>
                        <button type="button" className="ne-iconbtn" onClick={() => setPaletteOpen(true)} aria-label="Search">
                            <Search size={18} />
                        </button>
                        <div className="ne-phonebar-profile" onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="ne-avatarbtn" onClick={() => setProfileOpen(!isProfileOpen)} aria-label="Account" aria-expanded={isProfileOpen}>
                                <UserAvatar userId={user?.id} name={user?.name} photoVersion={user?.photoVersion} size={30} />
                            </button>
                            {isProfileOpen && (
                                <div className="ne-profile-pop" role="menu">
                                    <div className="ne-profile-who">
                                        <strong>{user?.name || 'Signed in'}</strong>
                                        <span>{user?.email}</span>
                                        {user?.role && <span className="ne-profile-role">{user.role}</span>}
                                    </div>
                                    <button type="button" role="menuitem" className="ne-profile-out ne-profile-link" onClick={() => { setProfileOpen(false); navigate('/profile'); }}>
                                        <UserCircle size={16} /> My profile
                                    </button>
                                    <button type="button" role="menuitem" className="ne-profile-out" onClick={() => { setProfileOpen(false); logout(); navigate('/login'); }}>
                                        <LogOut size={16} /> Sign out
                                    </button>
                                </div>
                            )}
                        </div>
                    </header>
                )}

                {!isOnline && (
                    <div className="network-status-banner offline" role="status">
                        <WifiOff size={16} />
                        <span>Offline · {pendingCount > 0 ? `${pendingCount} changes will be sent when you are back online` : 'showing saved data'}</span>
                    </div>
                )}
                {isOnline && syncStatus === 'syncing' && (
                    <div className="network-status-banner syncing" role="status">
                        <RefreshCw size={16} className="spin" />
                        <span>Sending your saved changes…</span>
                    </div>
                )}

                <main className="main-content">
                    <Outlet />
                </main>

                {isPhone && showInstallPrompt && !isStandalone && (
                    <div className="pwa-install-banner">
                        <div className="pwa-install-info">
                            <div className="pwa-install-logo"><Download size={16} /></div>
                            <div className="pwa-install-text">
                                <h5>Add NexEagle CMS</h5>
                                <p>Install to your home screen for quick access</p>
                            </div>
                        </div>
                        <div className="pwa-install-actions">
                            <button className="pwa-install-btn" onClick={handleInstallClick}>Add</button>
                            <button className="pwa-close-btn" onClick={() => setShowInstallPrompt(false)} aria-label="Dismiss"><X size={16} /></button>
                        </div>
                    </div>
                )}

                {isPhone && sheetOpen && (
                    <div className="ne-sheet-backdrop" onClick={() => setSheetOpen(false)}>
                        <div className="ne-sheet" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
                            <div className="ne-sheet-handle" aria-hidden="true" />
                            <div className="ne-sheet-body">
                                {groups.map(g => (
                                    <section key={g.key} className="ne-sheet-group" aria-label={g.label || 'Home'}>
                                        {g.label && <h2>{g.label}</h2>}
                                        <div className="ne-sheet-grid">
                                            {g.items.map(item => {
                                                const Icon = item.icon;
                                                const count = item.badge ? badges[item.badge] : 0;
                                                return (
                                                    <Link key={item.key} to={item.to} className={`ne-sheet-item ${isItemActive(item, location.pathname) ? 'is-active' : ''}`}
                                                        onClick={() => { if (item.key === 'chat') resetUnread(); setSheetOpen(false); }}>
                                                        <Icon size={20} aria-hidden="true" />
                                                        <span>{item.short || item.label}</span>
                                                        {count > 0 && <span className={`ne-sheet-count ${(item.badge === 'ddwork' && ddLate) || (item.badge === 'whatsapp' && waUrgent) || (item.badge === 'social' && socialUrgent) || (item.badge === 'google' && googleUrgent) ? 'is-urgent' : ''}`}>{count}</span>}
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </section>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {isPhone && (
                    <nav className="ne-tabs" aria-label="Main">
                        {tabs.map(t => {
                            const Icon = t.icon;
                            return (
                                <Link key={t.key} to={t.to} className={`ne-tab ${t.on && !sheetOpen ? 'is-on' : ''}`} aria-current={t.on ? 'page' : undefined}
                                    onClick={() => { if (t.key === 'chat') resetUnread(); setSheetOpen(false); }}>
                                    <span className="ne-tab-ico"><Icon size={21} aria-hidden="true" />{t.count > 0 && <span className="ne-tab-count">{t.count > 99 ? '99+' : t.count}</span>}</span>
                                    <span>{t.label}</span>
                                </Link>
                            );
                        })}
                        <button type="button" className={`ne-tab ${menuTabOn ? 'is-on' : ''}`} onClick={() => setSheetOpen(o => !o)} aria-expanded={sheetOpen}>
                            <span className="ne-tab-ico"><MenuIcon size={21} aria-hidden="true" /></span>
                            <span>Menu</span>
                        </button>
                    </nav>
                )}
            </div>

            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </div>
    );
};

export default Layout;
