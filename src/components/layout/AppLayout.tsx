import type { ReactNode } from 'react';
import {
  Activity,
  BookOpen,
  CheckSquare,
  ClipboardList,
  CalendarDays,
  Database,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Users,
  ContactRound,
  GraduationCap,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MASTER_DATA } from '../../config/masterData';
import type { AdminUserPublic } from '../../types';
import { safeHttpUrl } from '../../utils/format';

export type ActiveView =
  | 'dashboard'
  | 'tasks'
  | 'task-detail'
  | 'student-recap'
  | 'admin-login'
  | 'admin-tasks'
  | 'reports'
  | 'activity-logs'
  | 'admin-accounts'
  | 'workspace-setup'
  | 'teachers'
  | 'subjects'
  | 'timetable'
  | 'academic-periods';

interface AppLayoutProps {
  view: ActiveView;
  pageTitle: string;
  admin: AdminUserPublic | null;
  darkMode: boolean;
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  globalSearch: string;
  loadingData: boolean;
  workspaceConfigured: boolean;
  onToggleDarkMode: () => void;
  onToggleSidebarCollapsed: () => void;
  onSetMobileDrawerOpen: (open: boolean) => void;
  onGlobalSearchChange: (val: string) => void;
  onNavigate: (nextView: ActiveView) => void;
  onRefreshData: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppLayout({
  view,
  pageTitle,
  admin,
  darkMode,
  sidebarCollapsed,
  mobileDrawerOpen,
  globalSearch,
  loadingData,
  workspaceConfigured,
  onToggleDarkMode,
  onToggleSidebarCollapsed,
  onSetMobileDrawerOpen,
  onGlobalSearchChange,
  onNavigate,
  onRefreshData,
  onLogout,
  children,
}: AppLayoutProps) {
  const isAdmin = Boolean(admin);
  const isSuperAdmin = admin?.role === 'SUPER_ADMIN';
  const avatarSrc = safeHttpUrl(admin?.avatarUrl);

  const navItemClass = (active: boolean) =>
    `group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      active
        ? 'bg-[#D71920]/10 text-[#B5121B] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
        : 'text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
    }`;

  const renderSidebarInner = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <div className="flex h-full flex-col justify-between">
        <div>
          {/* Brand Header */}
          <div
            className={`flex items-center border-b border-[#E5E5E5] px-4 py-4 dark:border-[#333333] ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2.5 text-left"
              title="Kajenter Task — X ICP TKJ SMK Telkom Malang"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D71920] text-white dark:bg-[#EF4444]">
                <CheckSquare className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <span className="block font-display text-sm font-bold tracking-tight text-[#171717] dark:text-white whitespace-nowrap">
                    Kajenter Task
                  </span>
                  <span className="block text-[11px] font-medium text-[#737373] dark:text-[#A3A3A3] truncate">
                    {MASTER_DATA.className} · {MASTER_DATA.schoolName}
                  </span>
                </div>
              )}
            </button>

            {isMobile && (
              <button
                type="button"
                onClick={() => onSetMobileDrawerOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] dark:text-[#A3A3A3] dark:hover:bg-[#222222]"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Navigasi Utama */}
          <nav className="space-y-1 px-3 py-4">
            {!collapsed && (
              <p className="px-3 pb-1 text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                Utama
              </p>
            )}

            <button
              type="button"
              title="Dashboard"
              onClick={() => onNavigate('dashboard')}
              className={navItemClass(view === 'dashboard')}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Dashboard</span>}
            </button>

            <button
              type="button"
              title="Semua Tugas"
              onClick={() => onNavigate('tasks')}
              className={navItemClass(view === 'tasks' || (view === 'task-detail' && !isAdmin))}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Semua Tugas</span>}
            </button>

            <button
              type="button"
              title="Rekap Siswa"
              onClick={() => onNavigate('student-recap')}
              className={navItemClass(view === 'student-recap')}
            >
              <Users className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Rekap Siswa</span>}
            </button>

            <button type="button" title="List Guru" onClick={() => onNavigate('teachers')} className={navItemClass(view === 'teachers')}>
              <ContactRound className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">List Guru</span>}
            </button>
            <button type="button" title="Jadwal Pelajaran" onClick={() => onNavigate('timetable')} className={navItemClass(view === 'timetable')}>
              <CalendarDays className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">Jadwal Pelajaran</span>}
            </button>

            {!isAdmin && !workspaceConfigured && (
              <button
                type="button"
                title="Pengaturan Sistem"
                onClick={() => onNavigate('workspace-setup')}
                className={navItemClass(view === 'workspace-setup')}
              >
                <Database className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">Pengaturan Sistem</span>}
              </button>
            )}

            {/* Menu Administrasi untuk Sekretaris & Super Admin yang sudah login */}
            {isAdmin && (
              <div className="pt-4">
                {!collapsed && (
                  <p className="px-3 pb-1 text-xs font-medium text-[#737373] dark:text-[#A3A3A3]">
                    Administrasi
                  </p>
                )}

                <button
                  type="button"
                  title="Manajemen Tugas"
                  onClick={() => onNavigate('admin-tasks')}
                  className={navItemClass(
                    view === 'admin-tasks' || (view === 'task-detail' && isAdmin)
                  )}
                >
                  <ClipboardList className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">Manajemen Tugas</span>}
                </button>

                <button
                  type="button"
                  title="Laporan"
                  onClick={() => onNavigate('reports')}
                  className={navItemClass(view === 'reports')}
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">Laporan</span>}
                </button>

                <button type="button" title="Mata Pelajaran" onClick={() => onNavigate('subjects')} className={navItemClass(view === 'subjects')}>
                  <BookOpen className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">Mata Pelajaran</span>}
                </button>
                <button type="button" title="Pengaturan Akademik" onClick={() => onNavigate('academic-periods')} className={navItemClass(view === 'academic-periods')}>
                  <GraduationCap className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">Pengaturan Akademik</span>}
                </button>

                {!isSuperAdmin && (
                  <button
                    type="button"
                    title="Profil & Password"
                    onClick={() => onNavigate('admin-accounts')}
                    className={navItemClass(view === 'admin-accounts')}
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">Profil Saya</span>}
                  </button>
                )}

                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      title="Activity Log"
                      onClick={() => onNavigate('activity-logs')}
                      className={navItemClass(view === 'activity-logs')}
                    >
                      <Activity className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Activity Log</span>}
                    </button>

                    <button
                      type="button"
                      title="Pengaturan Akun"
                      onClick={() => onNavigate('admin-accounts')}
                      className={navItemClass(view === 'admin-accounts')}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Pengaturan Akun</span>}
                    </button>

                    <button
                      type="button"
                      title="Pengaturan Sistem"
                      onClick={() => onNavigate('workspace-setup')}
                      className={navItemClass(view === 'workspace-setup')}
                    >
                      <Database className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">Pengaturan Sistem</span>}
                    </button>
                  </>
                )}
              </div>
            )}
          </nav>
        </div>

        {/* Footer Sidebar */}
        <div className="space-y-2 border-t border-[#E5E5E5] p-3 dark:border-[#333333]">
          {!isMobile && (
            <button
              type="button"
              onClick={onToggleSidebarCollapsed}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
              title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4" />
                  <span>Ciutkan Menu</span>
                </>
              )}
            </button>
          )}

          {admin ? (
            <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] p-2.5 dark:border-[#333333] dark:bg-[#222222]">
              <div className={`mb-2 flex items-center gap-2.5 ${collapsed ? 'justify-center' : 'px-1'}`}>
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={admin.fullName}
                    className="h-8 w-8 shrink-0 rounded-full border border-[#E5E5E5] object-cover dark:border-[#333333]"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D71920] text-xs font-bold text-white dark:bg-[#EF4444]">
                    {admin.fullName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                {!collapsed && (
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#171717] dark:text-white">
                      {admin.fullName}
                    </div>
                    <div className="text-xs text-[#737373] dark:text-[#A3A3A3]">
                      {admin.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Sekretaris'}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Keluar"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171717] hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#1B1B1B] dark:text-white dark:hover:bg-[#333333]"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span>Keluar</span>}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('admin-login')}
              title="Masuk Pengelola"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Masuk Pengelola</span>}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#F7F7F8] text-[#171717] dark:bg-[#111111] dark:text-white">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E5E5E5] bg-white transition-all duration-200 lg:block dark:border-[#333333] dark:bg-[#1B1B1B] ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarInner(false)}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => onSetMobileDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-50 h-full w-72 border-r border-[#E5E5E5] bg-white dark:border-[#333333] dark:bg-[#1B1B1B]"
            >
              {renderSidebarInner(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E5E5E5] bg-white/95 px-3.5 py-2.5 backdrop-blur-md sm:gap-4 sm:px-6 sm:py-3 dark:border-[#333333] dark:bg-[#1B1B1B]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onSetMobileDrawerOpen(true)}
              className="rounded-lg border border-[#E5E5E5] p-2 text-[#171717] hover:bg-[#F7F7F8] lg:hidden dark:border-[#333333] dark:text-white dark:hover:bg-[#222222]"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#737373] sm:inline dark:text-[#A3A3A3]">
                {MASTER_DATA.className} · {MASTER_DATA.schoolName}
              </span>
              <span className="hidden text-[#E5E5E5] sm:inline dark:text-[#333333]">/</span>
              <span className="truncate font-display font-semibold text-[#171717] dark:text-white">
                {pageTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {view === 'dashboard' && (
              <div className="relative hidden md:block md:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#737373] dark:text-[#A3A3A3]" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => onGlobalSearchChange(e.target.value)}
                  placeholder="Cari tugas cepat..."
                  className="w-full rounded-lg border border-[#E5E5E5] bg-[#F7F7F8] py-1.5 pr-3 pl-8 text-xs text-[#171717] outline-none focus:border-[#D71920] focus:bg-white dark:border-[#333333] dark:bg-[#111111] dark:text-white dark:focus:border-[#EF4444]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={onRefreshData}
              disabled={loadingData}
              title="Muat Ulang Data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F7F7F8] disabled:opacity-50 dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333] whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Ubah tema terang atau gelap"
              className="rounded-lg border border-[#E5E5E5] bg-white p-2 text-[#171717] transition-colors hover:bg-[#F7F7F8] dark:border-[#333333] dark:bg-[#222222] dark:text-white dark:hover:bg-[#333333]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {admin && (
              <div className="hidden items-center gap-2 border-l border-[#E5E5E5] pl-2.5 sm:flex dark:border-[#333333]">
                {avatarSrc && (
                  <img
                    src={avatarSrc}
                    alt={admin.fullName}
                    className="h-6 w-6 rounded-full border border-[#E5E5E5] object-cover dark:border-[#333333]"
                  />
                )}
                <span className="text-xs font-medium text-[#171717] dark:text-white">
                  {admin.fullName}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Keluar"
                  className="rounded-lg p-1.5 text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#E5E5E5] bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.08)] backdrop-blur-md lg:hidden dark:border-[#2E2E2E] dark:bg-[#171717]/95 dark:shadow-[0_-4px_20px_-6px_rgba(0,0,0,0.45)]"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-150 active:scale-95 ${
              view === 'dashboard'
                ? 'bg-[#D71920]/10 font-semibold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
                : 'font-medium text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate leading-tight">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(isAdmin ? 'admin-tasks' : 'tasks')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-150 active:scale-95 ${
              view === 'tasks' || view === 'admin-tasks' || view === 'task-detail'
                ? 'bg-[#D71920]/10 font-semibold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
                : 'font-medium text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate leading-tight">Tugas</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('student-recap')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-150 active:scale-95 ${
              view === 'student-recap'
                ? 'bg-[#D71920]/10 font-semibold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
                : 'font-medium text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate leading-tight">Rekap</span>
          </button>

          <button
            type="button"
            onClick={() => onSetMobileDrawerOpen(true)}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-150 active:scale-95 ${
              mobileDrawerOpen
                ? 'bg-[#D71920]/10 font-semibold text-[#D71920] dark:bg-[#EF4444]/15 dark:text-[#EF4444]'
                : 'font-medium text-[#737373] hover:bg-[#F7F7F8] hover:text-[#171717] dark:text-[#A3A3A3] dark:hover:bg-[#222222] dark:hover:text-white'
            }`}
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate leading-tight">Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
