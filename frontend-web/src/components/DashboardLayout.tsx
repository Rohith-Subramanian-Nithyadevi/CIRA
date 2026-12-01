import { LayoutDashboard, Users, BookOpen, LogOut, FileText, User, Home, BookMarked, Target, Database, Bell, ChevronLeft, Menu, X, Search, Building2, CheckSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import ThemeToggle from './ui/ThemeToggle';
import { FacultyNotificationBell } from './dashboard/FacultyNotifications';
import { apiClient } from '../lib/apiClient';
import { hasDevFeatureAccess } from '../lib/devAccess';
import sidebarBannerImg from '../assets/sidebarimg.png';

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export interface DashboardNavGroup {
  label: string;
  items: DashboardNavItem[];
}

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
  activeTab: string;
  onTabChange: (tab: string) => void;
  isDemo?: boolean;
  onToggleDemo?: (val: boolean) => void;
  facultyNavigation?: DashboardNavGroup[];
  onCommandPalette?: () => void;
  facultySidebarCollapsible?: boolean;
}

const DEMO_ANNOUNCEMENT_IDS = ['1', '2', '3'];

const readIdList = (key: string): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function DashboardLayout({ children, title, activeTab, onTabChange, isDemo, onToggleDemo, facultyNavigation, onCommandPalette }: DashboardLayoutProps) {
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavRef = useRef<HTMLElement>(null);
  const user = JSON.parse(localStorage.getItem('cira_user') || '{}');
  const role = user.role || 'STUDENT';
  const useFacultyNavigation = (role === 'FACULTY' || role === 'ADMIN') && Boolean(facultyNavigation);

  const portalSubtitle =
    role === 'ADMIN' ? 'Admin Portal' : role === 'FACULTY' ? 'Faculty Portal' : 'Student Portal';

  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('cira_sidebar_collapsed') === 'true';
  });

  const [newAnnouncementCount, setNewAnnouncementCount] = useState(0);

  const refreshAnnouncementBadge = useCallback(async () => {
    if (role !== 'STUDENT') return;
    const userKey = user.id || 'default';

    if (isDemo) {
      const dismissed = readIdList(`cira_dismissed_announcements_${userKey}`);
      const seen = readIdList(`cira_seen_announcements_${userKey}`);
      const unseen = DEMO_ANNOUNCEMENT_IDS.filter((id) => !dismissed.includes(id) && !seen.includes(id));
      setNewAnnouncementCount(unseen.length);
      return;
    }

    try {
      const res = await apiClient.fetch('/api/v1/student/announcements');
      const data = await res.json();
      if (data?.success && Array.isArray(data.data)) {
        const unread =
          typeof data.unreadCount === 'number'
            ? data.unreadCount
            : data.data.filter(
                (item: { id?: string; isDismissed?: boolean; isSeen?: boolean }) =>
                  item?.id && !item.isDismissed && !item.isSeen
              ).length;
        setNewAnnouncementCount(unread);
      }
    } catch {
      // Keep existing badge count if background refresh fails
    }
  }, [isDemo, role, user.id]);

  useEffect(() => {
    refreshAnnouncementBadge();
    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount?: number }>).detail;
      if (typeof detail?.unreadCount === 'number') {
        setNewAnnouncementCount(detail.unreadCount);
        return;
      }
      refreshAnnouncementBadge();
    };
    window.addEventListener('cira_announcements_updated', handleUpdate);
    return () => window.removeEventListener('cira_announcements_updated', handleUpdate);
  }, [refreshAnnouncementBadge]);

  useEffect(() => {
    if (localStorage.getItem('cira_theme') === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('cira_sidebar_collapsed', String(next));
      return next;
    });
  }, []);

  // Ctrl+B / Cmd+B toggles sidebar open and closed
  useEffect(() => {
    const handleSidebarShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b') {
        const target = event.target as HTMLElement | null;
        if (target?.isContentEditable) return;
        event.preventDefault();
        if (window.innerWidth < 768) {
          setMobileNavOpen((prev) => !prev);
        } else {
          toggleSidebar();
        }
      }
    };
    document.addEventListener('keydown', handleSidebarShortcut);
    return () => document.removeEventListener('keydown', handleSidebarShortcut);
  }, [toggleSidebar]);

  const handleLogout = () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    navigate('/');
  };

  const getNavClass = (tab: string, forceExpanded = false) => {
    const collapsed = isCollapsed && !forceExpanded;
    const isActive = activeTab === tab;
    return `group relative flex items-center w-full ${collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'} rounded-xl transition-all duration-150 text-sm cursor-pointer min-h-[40px] ${
      isActive
        ? 'bg-maroon/[0.08] dark:bg-rose-500/15 text-maroon dark:text-rose-300 font-semibold'
        : 'text-gray-body dark:text-neutral-300 hover:text-ink dark:hover:text-white hover:bg-cream-edge/40 dark:hover:bg-neutral-800/70 font-medium'
    }`;
  };

  const ActiveIndicator = ({ tab }: { tab: string }) =>
    activeTab === tab ? (
      <span
        aria-hidden="true"
        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-maroon dark:bg-rose-400"
      />
    ) : null;

  const SectionHeader = ({ title: sectionTitle, forceExpanded = false }: { title: string; forceExpanded?: boolean }) =>
    isCollapsed && !forceExpanded ? (
      <div className="my-2.5 mx-2 border-t border-border-soft/70 dark:border-neutral-800" title={sectionTitle} />
    ) : (
      <div className="px-3 pt-4 pb-1.5 mt-1 border-t border-border-soft/50 dark:border-neutral-800/70 first:border-t-0 first:mt-0 first:pt-1">
        <h4 className="text-[10px] font-bold text-gray-body/75 dark:text-neutral-500 uppercase tracking-wider">{sectionTitle}</h4>
      </div>
    );

  useEffect(() => {
    setMobileNavOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!useFacultyNavigation || !onCommandPalette) return;
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onCommandPalette();
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [onCommandPalette, useFacultyNavigation]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const firstFocusable = mobileNavRef.current?.querySelector<HTMLElement>('button');
    firstFocusable?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileNavOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = mobileNavRef.current
        ? Array.from(mobileNavRef.current.querySelectorAll<HTMLButtonElement>('button')).filter((button) => !button.disabled)
        : [];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavOpen]);

  const renderFacultyNavigation = (closeOnSelect = false) => {
    const showLabels = closeOnSelect || !isCollapsed;
    return (
      <>
        {facultyNavigation?.map((group) => (
          <React.Fragment key={group.label}>
            <SectionHeader title={group.label} forceExpanded={closeOnSelect} />
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  title={!showLabels ? item.label : undefined}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  onClick={() => {
                    onTabChange(item.id);
                    if (closeOnSelect) setMobileNavOpen(false);
                  }}
                  className={getNavClass(item.id, closeOnSelect)}
                >
                  <ActiveIndicator tab={item.id} />
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${showLabels ? 'mr-3' : ''}`} />
                  {showLabels && <span className="flex-1 text-left truncate">{item.label}</span>}
                  {item.badge && showLabels && (
                    <span className="rounded-full bg-maroon px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </React.Fragment>
        ))}
      </>
    );
  };

  const handleNavClick = (tab: string, closeOnSelect = false) => {
    onTabChange(tab);
    if (closeOnSelect) setMobileNavOpen(false);
  };

  const renderRoleNavigation = (closeOnSelect = false) => {
    const showLabels = closeOnSelect || !isCollapsed;
    const navClass = (tab: string) => getNavClass(tab, closeOnSelect);
    const iconMargin = showLabels ? 'mr-3' : '';

    if ((role === 'FACULTY' || role === 'ADMIN') && useFacultyNavigation) {
      return renderFacultyNavigation(closeOnSelect);
    }

    if (role === 'ADMIN') {
      return (
        <>
          <button title={!showLabels ? 'Overview' : undefined} aria-current={activeTab === 'home' ? 'page' : undefined} onClick={() => handleNavClick('home', closeOnSelect)} className={navClass('home')}>
            <ActiveIndicator tab="home" />
            <Home className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Overview</span>}
          </button>
          <button title={!showLabels ? 'Faculty Approvals' : undefined} aria-current={activeTab === 'approvals' ? 'page' : undefined} onClick={() => handleNavClick('approvals', closeOnSelect)} className={navClass('approvals')}>
            <ActiveIndicator tab="approvals" />
            <CheckSquare className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Faculty Approvals</span>}
          </button>
          <button title={!showLabels ? 'User Management' : undefined} aria-current={activeTab === 'users' ? 'page' : undefined} onClick={() => handleNavClick('users', closeOnSelect)} className={navClass('users')}>
            <ActiveIndicator tab="users" />
            <Users className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">User Management</span>}
          </button>
          <button title={!showLabels ? 'Departments' : undefined} aria-current={activeTab === 'departments' ? 'page' : undefined} onClick={() => handleNavClick('departments', closeOnSelect)} className={navClass('departments')}>
            <ActiveIndicator tab="departments" />
            <Building2 className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Departments</span>}
          </button>
          <button title={!showLabels ? 'Student Reports' : undefined} aria-current={activeTab === 'reports' ? 'page' : undefined} onClick={() => handleNavClick('reports', closeOnSelect)} className={navClass('reports')}>
            <ActiveIndicator tab="reports" />
            <Users className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Student Reports</span>}
          </button>
          <button title={!showLabels ? 'My Profile' : undefined} aria-current={activeTab === 'profile' ? 'page' : undefined} onClick={() => handleNavClick('profile', closeOnSelect)} className={navClass('profile')}>
            <ActiveIndicator tab="profile" />
            <User className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">My Profile</span>}
          </button>
        </>
      );
    }

    if (role === 'FACULTY') {
      return (
        <>
          <button title={!showLabels ? 'Overview' : undefined} aria-current={activeTab === 'home' ? 'page' : undefined} onClick={() => handleNavClick('home', closeOnSelect)} className={navClass('home')}>
            <ActiveIndicator tab="home" />
            <Home className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Overview</span>}
          </button>
          <button title={!showLabels ? 'Student Directory' : undefined} aria-current={activeTab === 'students' ? 'page' : undefined} onClick={() => handleNavClick('students', closeOnSelect)} className={navClass('students')}>
            <ActiveIndicator tab="students" />
            <Users className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Student Directory</span>}
          </button>
          <button title={!showLabels ? 'Student Reports' : undefined} aria-current={activeTab === 'reports' ? 'page' : undefined} onClick={() => handleNavClick('reports', closeOnSelect)} className={navClass('reports')}>
            <ActiveIndicator tab="reports" />
            <Users className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Student Reports</span>}
          </button>
          <button title={!showLabels ? 'Quizzes' : undefined} aria-current={activeTab === 'quizzes' ? 'page' : undefined} onClick={() => handleNavClick('quizzes', closeOnSelect)} className={navClass('quizzes')}>
            <ActiveIndicator tab="quizzes" />
            <BookOpen className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Quizzes</span>}
          </button>
          <button title={!showLabels ? 'Assignments' : undefined} aria-current={activeTab === 'assignments' ? 'page' : undefined} onClick={() => handleNavClick('assignments', closeOnSelect)} className={navClass('assignments')}>
            <ActiveIndicator tab="assignments" />
            <FileText className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">Assignments</span>}
          </button>
          <button title={!showLabels ? 'My Profile' : undefined} aria-current={activeTab === 'profile' ? 'page' : undefined} onClick={() => handleNavClick('profile', closeOnSelect)} className={navClass('profile')}>
            <ActiveIndicator tab="profile" />
            <User className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
            {showLabels && <span className="truncate">My Profile</span>}
          </button>
        </>
      );
    }

    return (
      <>
        <button title={!showLabels ? 'Overview' : undefined} aria-current={activeTab === 'overview' ? 'page' : undefined} onClick={() => handleNavClick('overview', closeOnSelect)} className={navClass('overview')}>
          <ActiveIndicator tab="overview" />
          <LayoutDashboard className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Overview</span>}
        </button>
        <button
          title={!showLabels ? (newAnnouncementCount > 0 ? `Announcements (${newAnnouncementCount} new)` : 'Announcements') : undefined}
          aria-current={activeTab === 'announcements' ? 'page' : undefined}
          onClick={() => handleNavClick('announcements', closeOnSelect)}
          className={navClass('announcements')}
        >
          <ActiveIndicator tab="announcements" />
          <span className={`relative inline-flex shrink-0 ${iconMargin}`}>
            <Bell className="w-[18px] h-[18px]" />
            {!showLabels && newAnnouncementCount > 0 && (
              <span
                aria-label={`${newAnnouncementCount} new announcements`}
                className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-maroon text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#18181B]"
              >
                {newAnnouncementCount > 9 ? '9+' : newAnnouncementCount}
              </span>
            )}
          </span>
          {showLabels && (
            <>
              <span className="flex-1 text-left truncate">Announcements</span>
              {newAnnouncementCount > 0 && (
                <span
                  aria-label={`${newAnnouncementCount} new announcements`}
                  className="ml-2 min-w-[20px] h-5 px-1.5 rounded-full bg-maroon text-white text-[11px] font-bold flex items-center justify-center"
                >
                  {newAnnouncementCount > 99 ? '99+' : newAnnouncementCount}
                </span>
              )}
            </>
          )}
        </button>
        <button title={!showLabels ? 'Assignments' : undefined} aria-current={activeTab === 'assignments' ? 'page' : undefined} onClick={() => handleNavClick('assignments', closeOnSelect)} className={navClass('assignments')}>
          <ActiveIndicator tab="assignments" />
          <FileText className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Assignments</span>}
        </button>
        <button title={!showLabels ? 'Quizzes' : undefined} aria-current={activeTab === 'quizzes' ? 'page' : undefined} onClick={() => handleNavClick('quizzes', closeOnSelect)} className={navClass('quizzes')}>
          <ActiveIndicator tab="quizzes" />
          <BookOpen className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Quizzes</span>}
        </button>
        <button title={!showLabels ? 'Resource Hub' : undefined} aria-current={activeTab === 'resources' ? 'page' : undefined} onClick={() => handleNavClick('resources', closeOnSelect)} className={navClass('resources')}>
          <ActiveIndicator tab="resources" />
          <BookMarked className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Resource Hub</span>}
        </button>
        <button title={!showLabels ? 'My Goals' : undefined} aria-current={activeTab === 'goals' ? 'page' : undefined} onClick={() => handleNavClick('goals', closeOnSelect)} className={navClass('goals')}>
          <ActiveIndicator tab="goals" />
          <Target className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">My Goals</span>}
        </button>

        <SectionHeader title="Academic" forceExpanded={closeOnSelect} />
        <button title={!showLabels ? 'Topic Skills' : undefined} aria-current={activeTab === 'topics' ? 'page' : undefined} onClick={() => handleNavClick('topics', closeOnSelect)} className={navClass('topics')}>
          <ActiveIndicator tab="topics" />
          <BookMarked className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Topic Skills</span>}
        </button>
        <button title={!showLabels ? 'Analytics' : undefined} aria-current={activeTab === 'analytics' ? 'page' : undefined} onClick={() => handleNavClick('analytics', closeOnSelect)} className={navClass('analytics')}>
          <ActiveIndicator tab="analytics" />
          <Target className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">Analytics</span>}
        </button>
        <button title={!showLabels ? 'My Profile' : undefined} aria-current={activeTab === 'profile' ? 'page' : undefined} onClick={() => handleNavClick('profile', closeOnSelect)} className={navClass('profile')}>
          <ActiveIndicator tab="profile" />
          <User className={`w-[18px] h-[18px] shrink-0 ${iconMargin}`} />
          {showLabels && <span className="truncate">My Profile</span>}
        </button>
      </>
    );
  };

  const renderSidebarPromoCard = () => (
    <div className="mx-3 mb-2.5 rounded-xl overflow-hidden shadow-xs shrink-0 hidden [@media(min-height:600px)]:block bg-[#6B1128]">
      <img
        src={sidebarBannerImg}
        alt="Track, plan, and achieve — Manage your academics efficiently"
        className="w-full h-auto block object-cover scale-[1.03] select-none"
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-cream dark:bg-[#111113] flex text-ink dark:text-neutral-100 font-sans transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar"
        className={`${isCollapsed ? 'w-[72px]' : 'w-64'} border-r border-border-soft dark:border-neutral-800 bg-white dark:bg-[#18181B] flex flex-col hidden md:flex transition-all duration-200 ease-in-out shrink-0 h-[100dvh]`}
      >
        {/* Sidebar Brand Header */}
        <div className={`h-16 flex items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'} shrink-0`}>
          {!isCollapsed ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/img/android-chrome-512x512.png"
                  alt="CIRA Logo"
                  className="w-9 h-9 rounded-full object-contain shrink-0 select-none shadow-xs"
                />
                <div className="min-w-0">
                  <p className="font-bold tracking-tight text-[15px] text-ink dark:text-white leading-tight truncate">CIRA</p>
                  <p className="text-[11px] text-gray-body dark:text-neutral-400 leading-tight truncate">{portalSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSidebar}
                title="Collapse sidebar (Ctrl+B)"
                aria-label="Collapse sidebar"
                className="w-7 h-7 rounded-lg border border-border-soft dark:border-neutral-700 flex items-center justify-center text-gray-body dark:text-neutral-400 hover:text-ink dark:hover:text-white hover:bg-cream/70 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={toggleSidebar}
              title="Expand sidebar (Ctrl+B)"
              aria-label="Expand sidebar"
              className="w-9 h-9 rounded-full overflow-hidden hover:ring-2 hover:ring-maroon/30 transition-all shadow-xs cursor-pointer shrink-0"
            >
              <img
                src="/img/android-chrome-512x512.png"
                alt="CIRA Logo"
                className="w-full h-full object-contain select-none"
              />
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 min-h-0 px-2.5 py-2 space-y-1 overflow-y-auto">
          {renderRoleNavigation(false)}
        </nav>

        {!isCollapsed && role === 'STUDENT' && renderSidebarPromoCard()}

        <div className="p-2.5 border-t border-border-soft/70 dark:border-neutral-800 shrink-0">
          <button
            onClick={handleLogout}
            title={isCollapsed ? 'Logout' : undefined}
            aria-label="Logout"
            className={`flex items-center w-full ${isCollapsed ? 'justify-center p-2.5' : 'px-3 py-2'} text-gray-body dark:text-neutral-300 hover:text-ink dark:hover:text-white hover:bg-cream-edge/35 dark:hover:bg-neutral-800 rounded-xl transition-colors font-medium text-sm cursor-pointer`}
          >
            <LogOut className={`w-[18px] h-[18px] shrink-0 ${isCollapsed ? '' : 'mr-3'}`} />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Menu Trigger */}
      <button
        type="button"
        aria-label={useFacultyNavigation ? 'Open faculty navigation' : 'Open navigation'}
        onClick={() => setMobileNavOpen(true)}
        className="fixed left-3 top-3 z-30 rounded-lg border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#1E1E22] p-2.5 text-ink dark:text-white shadow-sm md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon/30"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
        {role === 'STUDENT' && newAnnouncementCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-maroon ring-2 ring-white dark:ring-[#1E1E22]"
          />
        )}
      </button>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setMobileNavOpen(false); }}>
          <aside ref={mobileNavRef} role="dialog" aria-modal="true" aria-label="Workspace navigation" className="flex h-full w-72 max-w-[85vw] flex-col bg-white dark:bg-[#18181B] shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-border-soft dark:border-neutral-800 px-4 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/img/android-chrome-512x512.png"
                  alt="CIRA Logo"
                  className="w-9 h-9 rounded-full object-contain shrink-0 select-none shadow-xs"
                />
                <div className="min-w-0">
                  <p className="font-bold text-[15px] text-ink dark:text-white leading-tight truncate">CIRA</p>
                  <p className="text-[11px] text-gray-body dark:text-neutral-400 leading-tight truncate">{portalSubtitle}</p>
                </div>
              </div>
              <button type="button" aria-label={useFacultyNavigation ? 'Close faculty navigation' : 'Close navigation'} onClick={() => setMobileNavOpen(false)} className="rounded-lg p-2 text-gray-body dark:text-neutral-300 hover:bg-cream dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-maroon/30">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 min-h-0 space-y-1 overflow-y-auto px-3 py-3">
              {renderRoleNavigation(true)}
            </nav>
            {role === 'STUDENT' && renderSidebarPromoCard()}
            <div className="border-t border-border-soft dark:border-neutral-800 p-3 shrink-0">
              <button onClick={handleLogout} className="flex w-full items-center rounded-xl px-3 py-2.5 text-sm font-medium text-gray-body dark:text-neutral-300 hover:bg-cream-edge/35 dark:hover:bg-neutral-800 hover:text-ink dark:hover:text-white">
                <LogOut className="mr-3 h-[18px] w-[18px]" /> Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-hidden">
        <div className="h-16 shrink-0 flex items-center justify-between gap-2 pl-14 md:pl-8 pr-3 sm:px-8 border-b border-border-soft dark:border-neutral-800 bg-white/85 dark:bg-[#18181B]/90 backdrop-blur-md transition-colors duration-200">
          <h2 className="min-w-0 flex-1 truncate text-base font-serif font-bold text-ink dark:text-white sm:text-xl">{title}</h2>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-4 lg:gap-6">
            <ThemeToggle />
            {useFacultyNavigation && onCommandPalette && (
              <button type="button" onClick={onCommandPalette} aria-label="Open command palette" className="flex items-center gap-2 rounded-lg border border-border-soft dark:border-neutral-700 bg-white dark:bg-[#242429] px-3 py-2 text-sm font-semibold text-gray-body dark:text-neutral-300 hover:bg-cream dark:hover:bg-neutral-800 dark:hover:text-white transition-colors">
                <Search className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Search</span> <kbd className="hidden rounded border border-border-soft dark:border-neutral-700 px-1.5 py-0.5 text-[10px] sm:inline">Ctrl K</kbd>
              </button>
            )}
            {useFacultyNavigation && <FacultyNotificationBell onNavigate={onTabChange} />}
            {onToggleDemo && (role === 'STUDENT' || role === 'FACULTY') && hasDevFeatureAccess(user.email) && (
              <div className="flex items-center gap-2 bg-cream-edge/40 dark:bg-neutral-800/80 px-2 sm:px-3 py-1.5 rounded-full border border-border-soft dark:border-neutral-700">
                <Database className="w-4 h-4 text-maroon dark:text-rose-400" />
                <span className="hidden text-xs font-bold text-ink dark:text-neutral-100 lg:inline">Demo Data</span>
                <button
                  onClick={() => onToggleDemo(!isDemo)}
                  aria-label="Toggle demo data"
                  className={`w-8 h-4 rounded-full flex items-center transition-colors cursor-pointer ${isDemo ? 'bg-maroon dark:bg-rose-500' : 'bg-gray-300 dark:bg-neutral-600'}`}
                >
                  <div className={`w-3 h-3 rounded-full bg-white dark:bg-white transition-transform ${isDemo ? 'translate-x-4' : 'translate-x-1'}`} />
                </button>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-3 border-l border-border-soft dark:border-neutral-700 pl-6">
              <div className="w-8 h-8 rounded-full bg-cream dark:bg-neutral-800 border border-border-soft dark:border-neutral-700 flex items-center justify-center">
                <span className="text-xs font-bold text-maroon dark:text-rose-400">
                  {role === 'ADMIN' ? 'AD' : role === 'FACULTY' ? 'FA' : 'ST'}
                </span>
              </div>
              <div className="text-sm">
                <p className="font-semibold text-ink dark:text-white leading-none">{user.name || 'User'}</p>
                <p className="text-gray-body dark:text-neutral-400 text-xs mt-1 leading-none">{role}</p>
              </div>
            </div>
          </div>
        </div>

        <div id="main-content" className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
