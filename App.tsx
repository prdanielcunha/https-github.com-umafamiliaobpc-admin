
import React, { createContext, useContext, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, getUserProfile, logout, isFirebaseConfigured, callSystemBootstrap } from './services/firebase';
import { UserProfile } from './types';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';

// STRICT: All views must be imported from ./views
import { Dashboard } from './views/Dashboard';
import { UsersPage } from './views/Users';
import { GovernancePage } from './views/Governance';
import { AppPermissionsPage } from './views/AppPermissions';
import { MigrationPage } from './views/Migration';
import { StructurePage } from './views/Structure';
import { RolesPage } from './views/Roles';
import { AssignmentsPage } from './views/Assignments';
import { LoginPage } from './views/Login';
import { ShieldAlert, Info, LockKeyhole, Loader2, AlertTriangle, LogOut } from 'lucide-react';

// --- Auth Context ---
interface AuthContextType {
  userProfile: UserProfile | null;
  loading: boolean;
  signOut: () => void;
  isDemo: boolean;
  demoLogin: () => void;
  hasPerm: (perm: string) => boolean;
  isMaster: () => boolean;
}

const AuthContext = createContext<AuthContextType>({ 
  userProfile: null, 
  loading: true, 
  signOut: () => {}, 
  isDemo: !isFirebaseConfigured,
  demoLogin: () => {},
  hasPerm: () => false,
  isMaster: () => false
});

export const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }: { children?: React.ReactNode }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(!isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      setLoading(false); 
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          // 1. Get Token Claims (Source of Truth for Security)
          let claims: any = {};
          try {
             const tokenResult = await firebaseUser.getIdTokenResult(true); 
             claims = {
              adminMaster: !!tokenResult.claims.adminMaster,
              perms: (tokenResult.claims.perms as string[]) || []
            };
          } catch (e) {
            console.warn("Token refresh failed", e);
          }

          // 2. Get DB Profile (Source of Truth for Display Info)
          let profile = null;
          try {
            profile = await getUserProfile(firebaseUser.uid);
          } catch (e) {
            console.warn("DB Profile fetch failed", e);
          }

          let finalProfile: UserProfile;

          if (profile) {
            finalProfile = { ...profile, claims };
          } else {
             finalProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || 'Usuário',
              photoURL: firebaseUser.photoURL,
              globalRoles: { adminMaster: claims.adminMaster }, 
              claims
            };
          }

          setUserProfile(finalProfile);
          setIsDemo(false);
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        console.error("Critical Auth Error:", err);
        setUserProfile(null); 
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const demoLogin = () => {
    setUserProfile({
      uid: "demo-admin-uid",
      email: "demo@familiaobpc.com.br",
      displayName: "Administrador Demo",
      photoURL: null,
      globalRoles: { adminMaster: true },
      claims: { adminMaster: true, perms: ['view_dashboard', 'manage_users', 'manage_structure', 'manage_roles', 'manage_finance', 'audit_logs'] }
    });
    setIsDemo(true);
  };

  const hasPerm = (perm: string) => {
    // FIX: Fallback to globalRoles (DB) if claims (Token) are missing/delayed
    if (userProfile?.claims?.adminMaster || userProfile?.globalRoles?.adminMaster) return true;
    return userProfile?.claims?.perms?.includes(perm) || false;
  };

  const isMaster = () => {
    return !!userProfile?.claims?.adminMaster || !!userProfile?.globalRoles?.adminMaster;
  };

  return (
    <AuthContext.Provider value={{ userProfile, loading, signOut: logout, isDemo, demoLogin, hasPerm, isMaster }}>
      {children}
    </AuthContext.Provider>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode; requiredPerm?: string }> = ({ children, requiredPerm }) => {
  const { userProfile, loading, signOut, isDemo, hasPerm, isMaster } = useAuth();
  const location = useLocation();
  const [bootstrapping, setBootstrapping] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const OWNER_EMAIL = "pastordanielpcunha@gmail.com";

  const handleBootstrap = async () => {
    setBootstrapping(true);
    setBootstrapError(null);
    try {
      await callSystemBootstrap();
      alert("Acesso Master Restaurado! A página será recarregada para atualizar suas permissões.");
      window.location.reload();
    } catch (e: any) {
      console.error(e);
      setBootstrapError(e.message || "Erro desconhecido ao tentar liberar acesso.");
      setBootstrapping(false);
    }
  };

  if (loading) return (
    <div className="h-screen flex flex-col items-center justify-center bg-brand-950 gap-4">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-extreme">Sincronizando...</p>
    </div>
  );

  if (!userProfile) return <Navigate to="/login" state={{ from: location }} replace />;

  const hasBasicAccess = isMaster() || (userProfile.claims?.perms && userProfile.claims.perms.length > 0) || isDemo;
  const isOwner = userProfile.email === OWNER_EMAIL;
  
  // CRITICAL FIX: Ensure Owner ALWAYS sees Bootstrap screen if Token Claim is missing,
  // preventing "Access Restricted" loops even if DB says they are master.
  const needsBootstrap = isOwner && !userProfile.claims?.adminMaster;

  // 1. Check Owner/Pending Access Logic
  if (!hasBasicAccess || needsBootstrap) {
    // Explicit return to avoid blue screen/redirect loops
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-brand-950 p-8 text-center relative overflow-hidden z-50">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
        
        <div className="glass-card p-12 rounded-[40px] border border-white/10 max-w-lg w-full shadow-[0_0_100px_rgba(0,0,0,0.5)] relative z-10">
           <div className="w-20 h-20 bg-rose-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 animate-pulse border border-rose-500/20">
             <ShieldAlert className="w-10 h-10 text-rose-500" />
           </div>
           
           <h2 className="text-3xl font-display font-black text-white uppercase tracking-tighter mb-4">
             {needsBootstrap ? "Sincronização Necessária" : "Acesso Pendente"}
           </h2>
           
           <div className="bg-brand-950/50 rounded-2xl p-4 mb-8 border border-white/5">
             <p className="text-slate-400 font-medium text-sm leading-relaxed">
               {needsBootstrap 
                 ? <span className="text-yellow-500">Seu token de segurança não possui privilégios de Master Admin, embora você seja o dono.</span>
                 : <span>A conta <strong className="text-white">{userProfile.email}</strong> foi criada, mas aguarda atribuição de perfil.</span>
               }
             </p>
           </div>

           {isOwner ? (
             <div className="space-y-4">
               {bootstrapError && (
                 <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start gap-3 text-left">
                   <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                   <div className="text-[10px] text-rose-200 font-medium leading-relaxed">
                     <strong>Falha:</strong> {bootstrapError}
                   </div>
                 </div>
               )}
               
               <button 
                 onClick={handleBootstrap} 
                 disabled={bootstrapping}
                 className="w-full h-14 rounded-2xl bg-primary text-brand-950 font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-yellow-400 transition-all shadow-xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
               >
                 {bootstrapping ? <Loader2 className="animate-spin w-5 h-5" /> : <LockKeyhole className="w-5 h-5" />}
                 {bootstrapping ? 'SINCRONIZANDO...' : 'RESTAURAR ACESSO MASTER'}
               </button>
               <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Painel do Dono do Sistema</p>
             </div>
           ) : (
             <button onClick={signOut} className="h-14 px-10 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 text-white font-black text-[11px] uppercase tracking-widest transition-all w-full">
               Sair e Tentar Outra Conta
             </button>
           )}
        </div>
      </div>
    );
  }

  // 2. Permission Check for Specific Routes
  if (requiredPerm && !hasPerm(requiredPerm)) {
    // Prevent infinite redirect loop if already at root
    if (location.pathname === '/') {
        return (
            <div className="h-screen flex flex-col items-center justify-center bg-brand-950 p-4 text-center">
                <ShieldAlert className="w-12 h-12 text-yellow-500 mb-4" />
                <h1 className="text-2xl font-black text-white uppercase tracking-tighter mb-2">Acesso Restrito</h1>
                <p className="text-slate-400 mb-6 text-sm max-w-md">Você não possui permissão para visualizar o Dashboard.</p>
                <div className="flex gap-4 justify-center">
                  {isOwner && (
                     <button onClick={() => window.location.reload()} className="flex items-center gap-2 px-6 py-3 bg-primary text-brand-950 rounded-full hover:bg-yellow-400 transition text-[10px] font-black uppercase tracking-widest">
                        Tentar Novamente
                     </button>
                  )}
                  <button onClick={signOut} className="flex items-center gap-2 px-6 py-3 bg-white/10 rounded-full hover:bg-white/20 transition text-[10px] font-black uppercase tracking-widest text-white">
                      <LogOut className="w-4 h-4" /> Sair
                  </button>
                </div>
            </div>
        );
    }
    return <Navigate to="/" replace />;
  }

  return (
    <ErrorBoundary>
      {isDemo && (
        <div className="fixed top-0 left-0 right-0 h-1 bg-primary/20 z-[100]">
          <div className="bg-primary h-full w-1/3 animate-[slide_3s_infinite_linear]" />
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-primary rounded-full flex items-center gap-2 shadow-2xl border border-white/20">
             <Info className="w-3 h-3 text-brand-950" />
             <span className="text-[9px] font-black text-brand-950 uppercase tracking-widest">DEMO MODE</span>
          </div>
        </div>
      )}
      <Layout userProfile={userProfile} signOut={signOut}>{children}</Layout>
    </ErrorBoundary>
  );
};

const App = () => {
  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<ProtectedRoute requiredPerm="view_dashboard"><Dashboard /></ProtectedRoute>} />
          <Route path="/users" element={<ProtectedRoute requiredPerm="manage_users"><UsersPage /></ProtectedRoute>} />
          <Route path="/structure" element={<ProtectedRoute requiredPerm="manage_structure"><StructurePage /></ProtectedRoute>} />
          <Route path="/roles" element={<ProtectedRoute requiredPerm="manage_roles"><RolesPage /></ProtectedRoute>} />
          <Route path="/assignments" element={<ProtectedRoute requiredPerm="manage_roles"><AssignmentsPage /></ProtectedRoute>} />
          <Route path="/governance" element={<ProtectedRoute requiredPerm="audit_logs"><GovernancePage /></ProtectedRoute>} />
          <Route path="/apps" element={<ProtectedRoute requiredPerm="view_dashboard"><AppPermissionsPage /></ProtectedRoute>} />
          <Route path="/migration" element={<ProtectedRoute requiredPerm="admin_master"><MigrationPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
};

export default App;
