
import React, { useState, useEffect } from 'react';
import { fetchUsers, fetchOrgRoles, fetchAssignments, callGrantAccess, callRevokeAccess, callSetAdminMaster } from '../services/firebase';
import { UserProfile, OrgRole, RoleAssignment } from '../types';
import { Card, Button, Input, Switch, Badge, Tooltip, Sheet } from '../components/ui';
import { Search, Shield, HelpCircle, Info, Lock, Key, Loader2, UserPlus, Trash2 } from 'lucide-react';
import { useAuth } from '../App';

export const GovernancePage = () => {
  const { userProfile: currentUser, isMaster } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<OrgRole[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignment[]>([]);
  
  const [search, setSearch] = useState('');
  const [processingUser, setProcessingUser] = useState<string | null>(null);
  
  // Grant Access Sheet
  const [isGrantOpen, setIsGrantOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [u, r, a] = await Promise.all([fetchUsers(), fetchOrgRoles(), fetchAssignments()]);
    setUsers(u);
    // Filtrar apenas roles de sistema para esta tela
    setRoles(r.filter(role => role.category === 'system_access' || role.category === 'admin'));
    // Filtrar assignments relevantes
    setAssignments(a);
  };

  const handleToggleAdminMaster = async (user: UserProfile) => {
    if (!currentUser || !isMaster()) {
      alert("Apenas Admin Masters podem promover outros.");
      return;
    }
    
    // Check current state from DB profile (legacy/display) or claims if available
    const isCurrentlyMaster = user.globalRoles?.adminMaster;
    const newState = !isCurrentlyMaster;
    
    if (!newState && !confirm("ATENÇÃO: Você está removendo o acesso MASTER deste usuário. Ele perderá controle total do sistema.")) return;

    setProcessingUser(user.uid);
    try {
      await callSetAdminMaster(user.uid, newState);
      // Optimistic update for UI
      setUsers(prev => prev.map(u => u.uid === user.uid ? { ...u, globalRoles: { ...u.globalRoles, adminMaster: newState } } : u));
    } catch (e) {
      console.error(e);
      alert("Erro ao alterar privilégio Master.");
    } finally {
      setProcessingUser(null);
    }
  };

  const handleGrantSystemRole = async () => {
    if (!selectedUser || !selectedRole) return;
    setGranting(true);
    try {
      await callGrantAccess(selectedUser, selectedRole);
      await loadData();
      setIsGrantOpen(false);
      setSelectedUser('');
      setSelectedRole('');
    } catch (e) {
      console.error(e);
      alert("Erro ao conceder acesso.");
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeSystemRole = async (uid: string, assignmentId: string) => {
    if (!confirm("Revogar este acesso?")) return;
    setProcessingUser(uid);
    try {
      await callRevokeAccess(uid, assignmentId);
      await loadData();
    } catch (e) {
      console.error(e);
      alert("Erro ao revogar acesso.");
    } finally {
      setProcessingUser(null);
    }
  };

  const filteredUsers = users.filter(u => 
    (u.displayName?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (u.email?.toLowerCase() || '').includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div className="max-w-4xl">
          <h1 className="text-2xl md:text-5xl font-display font-black text-white flex items-center gap-3 md:gap-4 uppercase tracking-tighter">
            <Shield className="w-6 h-6 md:w-12 md:h-12 text-primary" />
            Acessos do <span className="text-slate-700">Sistema</span>
          </h1>
          <p className="text-slate-400 mt-2 md:mt-3 max-w-2xl font-medium text-xs md:text-base">
            Gerencie quem pode acessar o Painel Admin. Permissões controladas via Cloud Functions.
          </p>
        </div>
        {isMaster() && (
          <Button onClick={() => setIsGrantOpen(true)} className="h-14 px-6 flex items-center gap-2">
            <Key className="w-5 h-5" /> Conceder Acesso
          </Button>
        )}
      </div>

      <Card className="max-w-7xl overflow-hidden">
        <div className="p-4 md:p-6 border-b border-white/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 md:gap-6">
          <div className="relative flex-1 w-full max-w-sm">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input 
              placeholder="BUSCAR USUÁRIO..." 
              className="pl-11 h-12 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Badge variant="warning">Segurança Nível 1</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.02] border-b border-white/5">
              <tr>
                <th className="px-6 py-4 md:py-6 text-left text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest min-w-[200px]">Usuário</th>
                <th className="px-6 py-4 md:py-6 text-center text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Admin Master</th>
                <th className="px-6 py-4 md:py-6 text-left text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest w-full">Cargos de Sistema Ativos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-20 text-center text-[10px] font-black text-slate-700 uppercase tracking-extreme">Nenhum registro encontrado</td>
                </tr>
              ) : (
                filteredUsers.map(user => {
                  const userSystemAssignments = assignments.filter(a => a.uid === user.uid && roles.some(r => r.id === a.roleId));

                  return (
                    <tr key={user.uid} className="hover:bg-white/[0.01] transition-colors group">
                      <td className="px-6 py-4 md:py-5">
                        <div className="flex items-center gap-3 md:gap-4">
                          <div className="w-10 h-10 rounded-lg bg-brand-900 flex items-center justify-center text-primary font-black border border-white/5">
                            {user.displayName?.[0] || 'U'}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-slate-200 truncate">{user.displayName}</span>
                            <span className="text-[10px] text-slate-500 truncate uppercase tracking-wide">{user.email}</span>
                            <span className="text-[9px] text-slate-700 font-mono">UID: {user.uid.substring(0,8)}...</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 md:py-5 text-center">
                        <div className="flex justify-center">
                           {processingUser === user.uid ? (
                             <Loader2 className="w-5 h-5 animate-spin text-primary" />
                           ) : (
                             <Switch 
                               checked={!!user.globalRoles?.adminMaster}
                               disabled={!isMaster()}
                               onCheckedChange={() => handleToggleAdminMaster(user)}
                             />
                           )}
                        </div>
                      </td>
                      <td className="px-6 py-4 md:py-5">
                        <div className="flex flex-wrap gap-2">
                           {userSystemAssignments.length > 0 ? userSystemAssignments.map(a => {
                             const roleName = roles.find(r => r.id === a.roleId)?.label || a.roleId;
                             return (
                               <Badge key={a.id} variant="outline" className="pr-1 gap-2 bg-white/5 border-white/10 text-slate-300">
                                 {roleName}
                                 {isMaster() && (
                                   <button 
                                     onClick={() => handleRevokeSystemRole(user.uid, a.id)}
                                     className="p-1 hover:bg-rose-500/20 hover:text-rose-400 rounded-full transition-colors"
                                   >
                                     <Trash2 className="w-3 h-3" />
                                   </button>
                                 )}
                               </Badge>
                             )
                           }) : (
                             <span className="text-slate-700 text-[10px] uppercase font-bold italic">Sem acesso ao sistema</span>
                           )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Sheet isOpen={isGrantOpen} onClose={() => setIsGrantOpen(false)} title="Conceder Acesso">
        <div className="space-y-6">
           <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-xs leading-relaxed">
             <Lock className="w-4 h-4 mb-2" />
             Esta ação concede acesso técnico ao painel administrativo. Assegure-se de escolher o nível correto.
           </div>

           <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Usuário</label>
             <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selectedUser} onChange={e => setSelectedUser(e.target.value)}>
               <option value="">Selecione...</option>
               {users.map(u => <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>)}
             </select>
           </div>

           <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Nível de Acesso (Cargo)</label>
             <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
               <option value="">Selecione...</option>
               {roles.map(r => (
                 <option key={r.id} value={r.id}>
                   {r.label} ({r.permissions?.length || 0} permissões)
                 </option>
               ))}
             </select>
           </div>

           <div className="pt-6 border-t border-white/5">
             <Button onClick={handleGrantSystemRole} disabled={!selectedUser || !selectedRole || granting} className="w-full h-16">
               {granting ? <Loader2 className="animate-spin" /> : 'CONCEDER ACESSO'}
             </Button>
           </div>
        </div>
      </Sheet>
    </div>
  );
};

export default function Page() { return null; }
