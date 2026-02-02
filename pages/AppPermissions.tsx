
import React, { useState, useEffect } from 'react';
import { fetchUsers, updateUserAppRoles, getAppRolesForUser } from '../services/firebase';
import { UserProfile, APP_IDS, AppId } from '../types';
import { Card, Input, Switch, Button } from '../components/ui';
import { Search, Grid, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../App';

export const AppPermissionsPage = () => {
  const { userProfile: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedApp, setSelectedApp] = useState<AppId>('calendar');
  const [userAppRoles, setUserAppRoles] = useState<Record<string, any>>({});
  const [search, setSearch] = useState('');
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [loadingRoles, setLoadingRoles] = useState(false);

  // Initial Data Load
  useEffect(() => {
    fetchUsers().then(setUsers);
  }, []);

  const filteredUsers = users.filter(u => 
    (u.displayName?.toLowerCase() || '').includes(search.toLowerCase())
  );

  // Pagination Logic
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = filteredUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Fetch roles ONLY for visible users
  useEffect(() => {
    const loadRoles = async () => {
      if (paginatedUsers.length === 0) return;
      setLoadingRoles(true);
      const rolesMap: Record<string, any> = { ...userAppRoles };
      
      await Promise.all(paginatedUsers.map(async (u) => {
        // Only fetch if we don't have it cached in state for this app session
        // Or strictly fetch every time to ensure freshness (choosing freshness here)
        rolesMap[u.uid] = await getAppRolesForUser(selectedApp, u.uid);
      }));
      
      setUserAppRoles(rolesMap);
      setLoadingRoles(false);
    };

    loadRoles();
  }, [selectedApp, currentPage, search, users.length]); 

  const handleToggle = async (user: UserProfile, role: string) => {
    if (!currentUser) return;
    const currentRoles = userAppRoles[user.uid] || {};
    const newRoles = { ...currentRoles, [role]: !currentRoles[role] };
    
    // Optimistic Update
    setUserAppRoles(prev => ({ ...prev, [user.uid]: newRoles }));
    
    try {
      await updateUserAppRoles(currentUser, user, selectedApp, newRoles);
    } catch (e) {
      console.error(e);
      // Revert on failure
      setUserAppRoles(prev => ({ ...prev, [user.uid]: currentRoles }));
      alert("Falha ao atualizar permissão.");
    }
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-display font-black text-white flex items-center gap-3 uppercase tracking-tighter">
            <Grid className="w-6 h-6 md:w-8 md:h-8 text-primary" />
            Permissões <span className="text-slate-700">App</span>
          </h1>
          <p className="text-xs md:text-sm text-slate-400 mt-2 font-medium">Controle granular de acesso por aplicativo.</p>
        </div>
        
        <div className="w-full md:w-72">
           <label className="text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Aplicativo Selecionado</label>
           <select 
            value={selectedApp} 
            onChange={(e) => { setSelectedApp(e.target.value as AppId); setCurrentPage(1); }}
            className="w-full h-12 md:h-14 rounded-xl md:rounded-2xl border border-white/10 bg-brand-950 px-4 text-xs md:text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
           >
             {APP_IDS.map(id => (
               <option key={id} value={id}>{id.charAt(0).toUpperCase() + id.slice(1)}</option>
             ))}
           </select>
        </div>
      </div>

      <Card className="p-0 overflow-hidden flex flex-col min-h-[600px]">
        <div className="p-4 md:p-6 border-b border-white/5">
           <div className="relative max-w-md">
             <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
             <Input 
                placeholder="BUSCAR USUÁRIO..." 
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                className="pl-11 h-12 text-xs"
              />
           </div>
        </div>

        {/* Scroll Wrapper Mobile First */}
        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-white/10 flex-1">
          <div className="min-w-[800px]">
            <table className="w-full text-sm">
              <thead className="bg-white/5 border-b border-white/5">
                <tr>
                  <th className="px-6 py-4 md:py-5 text-left text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Usuário</th>
                  <th className="px-4 py-4 md:py-5 text-center text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest w-32">App Admin</th>
                  <th className="px-4 py-4 md:py-5 text-center text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest w-32">Editor</th>
                  <th className="px-4 py-4 md:py-5 text-center text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest w-32">Membro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loadingRoles && paginatedUsers.length > 0 ? (
                  <tr><td colSpan={4} className="py-20 text-center text-[10px] font-black text-slate-600 uppercase tracking-extreme">Carregando permissões...</td></tr>
                ) : paginatedUsers.length === 0 ? (
                  <tr><td colSpan={4} className="py-20 text-center text-slate-600">Nenhum usuário encontrado.</td></tr>
                ) : (
                  paginatedUsers.map(user => (
                    <tr key={user.uid} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4 md:py-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand-900 flex items-center justify-center text-xs font-black text-primary border border-white/5">
                            {user.displayName?.[0] || 'U'}
                          </div>
                          <div className="font-bold text-slate-200 text-xs md:text-sm">{user.displayName}</div>
                        </div>
                      </td>
                      {['appAdmin', 'editor', 'member'].map(role => (
                        <td key={role} className="px-4 py-4 md:py-5 text-center">
                          <div className="flex justify-center">
                            <Switch 
                              checked={!!userAppRoles[user.uid]?.[role]}
                              onCheckedChange={() => handleToggle(user, role)}
                            />
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        
        {/* Pagination Footer */}
        <div className="p-4 border-t border-white/5 flex items-center justify-between bg-brand-950/30 mt-auto">
           <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest hidden sm:block">
             Página {currentPage} de {totalPages || 1}
           </div>
           <div className="flex gap-2 w-full sm:w-auto justify-between sm:justify-end">
             <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-10"
             >
               <ChevronLeft className="w-4 h-4 mr-1" /> Anterior
             </Button>
             <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest sm:hidden flex items-center">
                {currentPage} / {totalPages || 1}
             </div>
             <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="h-10"
             >
               Próxima <ChevronRight className="w-4 h-4 ml-1" />
             </Button>
           </div>
        </div>
      </Card>
    </div>
  );
};

export default function Page() { return null; }
