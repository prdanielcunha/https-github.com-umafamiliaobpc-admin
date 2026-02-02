
import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge, Sheet, cn } from '../components/ui';
import { UserCheck, Plus, XCircle, Search, Filter, Briefcase, Building2, Crown, ChevronRight, User, Loader2 } from 'lucide-react';
import { fetchAssignments, fetchOrgRoles, fetchUsers, fetchUnits, fetchMinistries, createAssignment, endAssignment } from '../services/firebase';
import { RoleAssignment, OrgRole, UserProfile, Unit, Ministry, RoleCategory } from '../types';
import { useAuth } from '../App';

export const AssignmentsPage = () => {
  const { userProfile } = useAuth();
  const [assignments, setAssignments] = useState<RoleAssignment[]>([]);
  const [roles, setRoles] = useState<OrgRole[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [ministries, setMinistries] = useState<Ministry[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'board' | 'list'>('board');

  // Filters
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterUnit, setFilterUnit] = useState<string>('all');

  // Form
  const [selUser, setSelUser] = useState('');
  const [selRole, setSelRole] = useState('');
  const [selUnit, setSelUnit] = useState('');
  const [selMinistry, setSelMinistry] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [a, r, u, un, m] = await Promise.all([
        fetchAssignments(), fetchOrgRoles(), fetchUsers(), fetchUnits(), fetchMinistries()
      ]);
      setAssignments(a);
      setRoles(r);
      setUsers(u);
      setUnits(un);
      setMinistries(m);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (uid: string) => users.find(u => u.uid === uid)?.displayName || 'Usuário Removido';
  const getRoleDef = (rid: string) => roles.find(r => r.id === rid);
  const getUnitName = (uid?: string) => units.find(u => u.id === uid)?.name || '-';
  const getMinistryName = (mid?: string) => ministries.find(m => m.id === mid)?.name || '-';

  const handleCreate = async () => {
    if (!userProfile || !selUser || !selRole) return;
    setProcessing(true);
    try {
      const roleDef = getRoleDef(selRole);
      
      await createAssignment(userProfile, {
        uid: selUser,
        roleId: selRole,
        scope: {
          unitId: roleDef?.scopeType === 'unit' ? selUnit : undefined,
          ministryId: roleDef?.scopeType === 'ministry' ? selMinistry : undefined
        },
        startAt: new Date().toISOString()
      });
      
      await loadData();
      setIsSheetOpen(false);
      // Reset form
      setSelUser(''); setSelRole(''); setSelUnit(''); setSelMinistry('');
    } catch (e) {
      console.error(e);
      alert("Erro ao criar atribuição");
    } finally {
      setProcessing(false);
    }
  };

  const handleEnd = async (id: string) => {
    if (!userProfile || !confirm("Encerrar atribuição? O usuário perderá este cargo imediatamente.")) return;
    setProcessing(true);
    try {
      await endAssignment(userProfile, id);
      await loadData();
    } finally {
      setProcessing(false);
    }
  };

  const filteredAssignments = assignments.filter(a => {
    const roleDef = getRoleDef(a.roleId);
    if (!roleDef) return false;

    const matchesSearch = getUserName(a.uid).toLowerCase().includes(search.toLowerCase()) ||
                          roleDef.label.toLowerCase().includes(search.toLowerCase());
    
    const matchesCategory = filterCategory === 'all' || roleDef.category === filterCategory;
    
    // Adjusted Unit Logic for List
    const strictUnitMatch = filterUnit === 'all' ? true : a.scope.unitId === filterUnit;

    return matchesSearch && matchesCategory && strictUnitMatch;
  });

  // --- Render Helpers ---

  const renderBoardView = () => {
    // Group by Unit -> Then by Role Priority
    return (
      <div className="space-y-12">
        {units.map(unit => {
          const unitAssignments = assignments.filter(a => a.scope.unitId === unit.id);
          const leadership = unitAssignments.filter(a => {
            const r = getRoleDef(a.roleId);
            return r && (r.category === 'pastoral' || r.category === 'board');
          });

          if (leadership.length === 0) return null;

          return (
            <div key={unit.id} className="space-y-4">
              <div className="flex items-center gap-4 border-b border-white/5 pb-2">
                <Building2 className="w-5 h-5 text-slate-500" />
                <h3 className="text-xl font-display font-black text-white uppercase tracking-tight">{unit.name} <span className="text-slate-600 text-sm tracking-widest ml-2">Liderança & Diretoria</span></h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {leadership
                  .sort((a, b) => {
                     // Priority Sort: Pastoral > Board
                     const rA = getRoleDef(a.roleId);
                     const rB = getRoleDef(b.roleId);
                     if (rA?.category === 'pastoral' && rB?.category !== 'pastoral') return -1;
                     if (rA?.category !== 'pastoral' && rB?.category === 'pastoral') return 1;
                     return 0;
                  })
                  .map(a => {
                    const r = getRoleDef(a.roleId);
                    const isPastor = r?.category === 'pastoral';
                    
                    return (
                      <Card key={a.id} className={cn("p-5 border flex items-center gap-4 transition-all hover:scale-[1.02]", isPastor ? "bg-primary/5 border-primary/20" : "bg-white/[0.02] border-white/5")}>
                         <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-lg", isPastor ? "bg-primary text-brand-950" : "bg-brand-900 text-slate-400 border border-white/10")}>
                            {isPastor ? <Crown className="w-6 h-6" /> : <Briefcase className="w-5 h-5" />}
                         </div>
                         <div className="min-w-0">
                           <div className="text-[10px] font-black uppercase tracking-extreme mb-1 opacity-70 flex items-center gap-2">
                             {r?.label}
                             {isPastor && <Badge variant="warning" className="px-1 py-0 h-4 text-[7px]">Líder</Badge>}
                           </div>
                           <div className="font-display font-bold text-white text-lg truncate">{getUserName(a.uid)}</div>
                           <div className="text-[9px] text-slate-500 font-mono mt-1">Desde {new Date(a.startAt).toLocaleDateString()}</div>
                         </div>
                      </Card>
                    );
                  })}
              </div>
            </div>
          );
        })}

        {/* Global/Network Leadership */}
        {(() => {
          const globalAssignments = assignments.filter(a => !a.scope.unitId && !a.scope.ministryId);
          const globalLeadership = globalAssignments.filter(a => {
             const r = getRoleDef(a.roleId);
             return r && (r.category === 'pastoral' || r.category === 'board' || r.category === 'system_access');
          });

          if (globalLeadership.length === 0) return null;

          return (
            <div className="space-y-4 pt-8 border-t border-white/5">
              <div className="flex items-center gap-4 border-b border-white/5 pb-2">
                <Crown className="w-5 h-5 text-primary" />
                <h3 className="text-xl font-display font-black text-white uppercase tracking-tight">Liderança Global / Rede</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {globalLeadership.map(a => {
                    const r = getRoleDef(a.roleId);
                    return (
                      <Card key={a.id} className="p-5 border bg-white/[0.02] border-white/5 flex items-center gap-4">
                         <div className="w-12 h-12 rounded-xl bg-brand-900 text-slate-400 border border-white/10 flex items-center justify-center shrink-0">
                            <User className="w-5 h-5" />
                         </div>
                         <div className="min-w-0">
                           <div className="text-[10px] font-black text-slate-500 uppercase tracking-extreme mb-1">{r?.label}</div>
                           <div className="font-display font-bold text-white text-lg truncate">{getUserName(a.uid)}</div>
                         </div>
                      </Card>
                    );
                })}
              </div>
            </div>
          )
        })()}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="text-[10px] font-black text-primary uppercase tracking-extreme block mb-2">Hierarquia & Responsabilidades</span>
          <h1 className="text-3xl md:text-5xl font-display font-black text-white uppercase tracking-tighter">Gestão de <span className="text-slate-700">Liderança</span></h1>
        </div>
        <Button onClick={() => setIsSheetOpen(true)} className="h-14 px-8 flex items-center gap-3">
          <Plus className="w-5 h-5" /> Nova Atribuição
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 bg-brand-900 rounded-2xl w-fit border border-white/5">
        <button 
          onClick={() => setActiveTab('board')}
          className={cn("px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", activeTab === 'board' ? "bg-primary text-brand-950 shadow-xl" : "text-slate-500 hover:text-slate-300")}
        >
          Visão Diretoria
        </button>
        <button 
          onClick={() => setActiveTab('list')}
          className={cn("px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", activeTab === 'list' ? "bg-primary text-brand-950 shadow-xl" : "text-slate-500 hover:text-slate-300")}
        >
          Lista Completa
        </button>
      </div>

      {activeTab === 'board' ? (
        renderBoardView()
      ) : (
        <Card className="min-h-[600px] flex flex-col">
          {/* Filters */}
          <div className="p-4 md:p-6 border-b border-white/5 flex flex-col md:flex-row gap-4">
             <div className="relative flex-1">
               <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
               <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por pessoa ou cargo..." className="pl-11 h-12 text-xs" />
             </div>
             <div className="flex gap-3">
               <select 
                 value={filterCategory} 
                 onChange={e => setFilterCategory(e.target.value)}
                 className="h-12 rounded-xl bg-brand-950 border border-white/10 px-4 text-white text-xs font-bold focus:ring-primary/50"
               >
                 <option value="all">Todas Categorias</option>
                 <option value="pastoral">Eclesiástico</option>
                 <option value="board">Diretoria</option>
                 <option value="ministry">Ministerial</option>
                 <option value="system_access">Sistema</option>
               </select>
               <select 
                 value={filterUnit} 
                 onChange={e => setFilterUnit(e.target.value)}
                 className="h-12 rounded-xl bg-brand-950 border border-white/10 px-4 text-white text-xs font-bold focus:ring-primary/50"
               >
                 <option value="all">Todas Unidades</option>
                 {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
               </select>
             </div>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-4">Pessoa</th>
                  <th className="px-6 py-4">Cargo / Função</th>
                  <th className="px-6 py-4">Escopo (Onde)</th>
                  <th className="px-6 py-4">Desde</th>
                  <th className="px-6 py-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAssignments.map(a => {
                  const r = getRoleDef(a.roleId);
                  return (
                    <tr key={a.id} className="hover:bg-white/[0.01]">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-brand-900 border border-white/10 flex items-center justify-center text-xs font-black text-primary">
                             {getUserName(a.uid)[0]}
                           </div>
                           <span className="font-bold text-white text-xs">{getUserName(a.uid)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={r?.category === 'system_access' ? 'warning' : 'outline'}>{r?.label}</Badge>
                      </td>
                      <td className="px-6 py-4 text-slate-400">
                        {a.scope.unitId ? <div className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {getUnitName(a.scope.unitId)}</div> : null}
                        {a.scope.ministryId ? <div className="flex items-center gap-1"><Filter className="w-3 h-3" /> {getMinistryName(a.scope.ministryId)}</div> : null}
                        {!a.scope.unitId && !a.scope.ministryId && <span className="text-emerald-500 text-[10px] uppercase font-bold">Global / Rede</span>}
                      </td>
                      <td className="px-6 py-4 text-[10px] text-slate-500 font-mono font-bold uppercase tracking-widest">
                        {new Date(a.startAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => handleEnd(a.id)} className="text-slate-600 hover:text-rose-500 transition-colors" title="Encerrar">
                          <XCircle className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Sheet isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)} title="Atribuir Cargo">
        <div className="space-y-6">
           <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-200 text-xs leading-relaxed">
             <strong>Nota:</strong> Atribuições definem responsabilidades e títulos. Para permissões de acesso ao painel, use cargos da categoria "Sistema".
           </div>

           <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Usuário</label>
             <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selUser} onChange={e => setSelUser(e.target.value)}>
               <option value="">Selecione...</option>
               {users.map(u => <option key={u.uid} value={u.uid}>{u.displayName}</option>)}
             </select>
           </div>
           
           <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Cargo</label>
             <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selRole} onChange={e => setSelRole(e.target.value)}>
               <option value="">Selecione...</option>
               <optgroup label="Eclesiástico / Liderança">
                 {roles.filter(r => r.category === 'pastoral' || r.category === 'board').map(r => <option key={r.id} value={r.id}>{r.label} ({r.scopeType})</option>)}
               </optgroup>
               <optgroup label="Ministerial">
                 {roles.filter(r => r.category === 'ministry').map(r => <option key={r.id} value={r.id}>{r.label} ({r.scopeType})</option>)}
               </optgroup>
               <optgroup label="Acesso Sistema">
                 {roles.filter(r => r.category === 'system_access').map(r => <option key={r.id} value={r.id}>{r.label} ({r.scopeType})</option>)}
               </optgroup>
               <optgroup label="Membros">
                 {roles.filter(r => r.category === 'member').map(r => <option key={r.id} value={r.id}>{r.label} ({r.scopeType})</option>)}
               </optgroup>
             </select>
           </div>

           {/* Conditional Inputs based on Role Scope */}
           {(() => {
             const r = roles.find(r => r.id === selRole);
             if (!r) return null;

             return (
               <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                 {r.scopeType === 'unit' && (
                   <div className="space-y-2">
                     <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Unidade Vinculada</label>
                     <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selUnit} onChange={e => setSelUnit(e.target.value)}>
                       <option value="">Selecione...</option>
                       {units.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                     </select>
                   </div>
                 )}

                 {r.scopeType === 'ministry' && (
                   <div className="space-y-2">
                     <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Ministério Específico</label>
                     <select className="w-full h-14 rounded-2xl bg-brand-950 border border-white/10 px-4 text-white text-sm" value={selMinistry} onChange={e => setSelMinistry(e.target.value)}>
                       <option value="">Selecione...</option>
                       {ministries.map(m => <option key={m.id} value={m.id}>{m.name} ({getUnitName(m.unitScope)})</option>)}
                     </select>
                   </div>
                 )}
               </div>
             )
           })()}

           <div className="pt-6 border-t border-white/5">
             <Button onClick={handleCreate} disabled={!selUser || !selRole || processing} className="w-full h-16">
               {processing ? <Loader2 className="animate-spin" /> : 'CONFIRMAR ATRIBUIÇÃO'}
             </Button>
           </div>
        </div>
      </Sheet>
    </div>
  );
};

export default function Page() { return null; }
