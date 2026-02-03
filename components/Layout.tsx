
import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, Shield, Grid, RefreshCw, LogOut, Menu, X, Building2, Briefcase, UserCheck
} from 'lucide-react';
import { cn } from './ui';
import { UserProfile } from '../types';

export const Layout = ({ children, userProfile, signOut }: { children?: React.ReactNode; userProfile: UserProfile | null; signOut: () => void }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  // Helper logic moved here to avoid circular dependency with App.tsx
  const isMaster = !!userProfile?.globalRoles?.adminMaster || !!userProfile?.claims?.adminMaster;
  
  const hasPerm = (perm: string) => {
    if (isMaster) return true;
    return userProfile?.claims?.perms?.includes(perm) || false;
  };

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/', perm: 'view_dashboard' },
    { label: 'Diretório', icon: Users, path: '/users', perm: 'manage_users' },
    { label: 'Estrutura', icon: Building2, path: '/structure', perm: 'manage_structure' },
    { label: 'Cargos', icon: Briefcase, path: '/roles', perm: 'manage_roles' },
    { label: 'Atribuições', icon: UserCheck, path: '/assignments', perm: 'manage_roles' },
    { label: 'Acessos & Gov.', icon: Shield, path: '/governance', perm: 'audit_logs' },
    // { label: 'Acessos App', icon: Grid, path: '/apps', perm: 'view_dashboard' },
    // { label: 'Migração', icon: RefreshCw, path: '/migration', perm: 'admin_master' },
  ];

  const visibleNavItems = navItems.filter(item => isMaster || hasPerm(item.perm));

  return (
    <div className="min-h-screen flex relative selection:bg-primary selection:text-brand-950 overflow-x-hidden bg-brand-950">
      <div className="fixed top-0 right-0 w-[300px] md:w-[1000px] h-[300px] md:h-[1000px] bg-primary/5 rounded-full blur-[80px] md:blur-[140px] pointer-events-none -z-10" />
      
      <aside className="hidden lg:flex w-72 flex-col glass-panel border-r border-white/5 fixed h-full z-40">
        <div className="h-24 flex items-center px-8">
          <div className="flex flex-col">
            <h1 className="font-display font-black text-white text-xl tracking-tighter uppercase leading-none">Admin <span className="text-primary">Central</span></h1>
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-extreme mt-1">Control Plane OBPC</span>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1 overflow-y-auto py-4">
          <p className="text-[9px] font-black text-slate-600 uppercase tracking-extreme mb-4 ml-4">Management</p>
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-4 py-4 rounded-xl transition-all duration-300 group relative",
                isActive ? "bg-white/5 text-white shadow-xl shadow-black/20" : "text-slate-500 hover:text-slate-200"
              )}
            >
              {({ isActive }) => (
                <>
                  {isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-full shadow-[0_0_15px_#EAB308]" />}
                  <item.icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-slate-600")} />
                  <span className="text-[10px] font-black uppercase tracking-widest">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-6 border-t border-white/5">
          <button onClick={signOut} className="flex items-center gap-3 px-4 py-4 rounded-xl text-rose-500 hover:bg-rose-500/10 w-full transition-all">
            <LogOut className="w-4 h-4" />
            <span className="text-[10px] font-black uppercase tracking-widest">Desconectar</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 lg:ml-72 flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 h-20 md:h-24 px-4 md:px-10 flex items-center justify-between glass-panel border-b border-white/5 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <button className="lg:hidden p-3 bg-white/5 rounded-xl text-white" onClick={() => setIsMobileMenuOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-lg md:text-xl font-display font-black text-white uppercase tracking-tighter truncate">
              {navItems.find(i => i.path === location.pathname)?.label || 'Painel'}
            </h2>
          </div>
          <div className="flex items-center gap-3 md:gap-6">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-primary rounded-xl flex items-center justify-center text-brand-950 font-black text-lg">
              {userProfile?.displayName?.[0] || 'A'}
            </div>
          </div>
        </header>

        <div className="p-4 md:p-8 lg:p-10 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-brand-950/95 backdrop-blur-xl" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[280px] bg-brand-950 border-r border-white/5 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-10">
               <h1 className="font-display font-black text-white text-xl uppercase tracking-tighter">Admin OBPC</h1>
               <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-500"><X className="w-5 h-5" /></button>
            </div>
            <nav className="space-y-2 flex-1">
              {visibleNavItems.map((item) => (
                <NavLink key={item.path} to={item.path} onClick={() => setIsMobileMenuOpen(false)} className={({ isActive }) => cn("flex items-center gap-4 px-5 py-4 rounded-xl transition-all", isActive ? "bg-primary text-brand-950 font-black" : "text-slate-400")}>
                  <item.icon className="w-5 h-5" />
                  <span className="text-[11px] uppercase tracking-widest">{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
};
