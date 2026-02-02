
import React, { useState, useEffect } from 'react';
import { fetchUsers, fetchUnits, fetchMinistries, fetchUserUnitMemberships, fetchUserMinistryMemberships, addUserToUnit, removeUserFromUnit, addUserToMinistry, removeUserFromMinistry, updateMinistryMembership } from '../services/firebase'; 
import { UserProfile, Unit, Ministry, UnitMembership, MinistryMembership, MinistryFunctions } from '../types';
import { Card, Input, Button, Badge, Sheet, Switch, cn } from '../components/ui';
import { Search, Edit2, Loader2, Trash2, Star, ShieldAlert, Building2, Layers, CheckCircle2, Mic2, Music, Settings, Radio } from 'lucide-react';
import { useAuth } from '../App';

export const UsersPage = () => {
  const { userProfile: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [ministries, setMinistries] = useState<Ministry[]>([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  
  // Relations State (Cache local para display rápido na tabela)
  const [allUnitMemberships, setAllUnitMemberships] = useState<Record<string, UnitMembership[]>>({});
  const [allMinistryMemberships, setAllMinistryMemberships] = useState<Record<string, MinistryMembership[]>>({});

  // Sheet State for specific user
  const [userUnits, setUserUnits] = useState<UnitMembership[]>([]);
  const [userMinistries, setUserMinistries] = useState<MinistryMembership[]>([]);
  const [loadingRelations, setLoadingRelations] = useState(false);
  const [processing, setProcessing] = useState(false);
  
  // Expanded Ministry for Function editing
  const [expandedMinistryId, setExpandedMinistryId] = useState<string | null>(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const isMaster = currentUser?.globalRoles?.adminMaster;

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [u, un, m] = await Promise.all([fetchUsers(), fetchUnits(), fetchMinistries()]);
    setUsers(u);
    setUnits(un);
    setMinistries(m);
  };

  useEffect(() => {
    if (selectedUser) {
      loadUserRelations(selectedUser.uid);
      setExpandedMinistryId(null);
    }
  }, [selectedUser]);

  const loadUserRelations = async (uid: string) => {
    setLoadingRelations(true);
    const [uu, um] = await Promise.all([
      fetchUserUnitMemberships(uid),
      fetchUserMinistryMemberships(uid)
    ]);
    setUserUnits(uu);
    setUserMinistries(um);
    
    // Update local cache for table display
    setAllUnitMemberships(prev => ({...prev, [uid]: uu}));
    setAllMinistryMemberships(prev => ({...prev, [uid]: um}));
    
    setLoadingRelations(false);
  };

  // --- UNIT LOGIC ---
  const handleToggleUnit = async (unitId: string, currentMembership?: UnitMembership) => {
    if (!currentUser || !selectedUser || processing) return;
    setProcessing(true);
    try {
      if (currentMembership) {
        if (currentMembership.isPrimary) {
          if (!confirm("Esta é a unidade primária. Ao remover, o usuário ficará sem unidade principal. Continuar?")) {
            setProcessing(false);
            return;
          }
        }
        await removeUserFromUnit(currentUser, currentMembership.id);
      } else {
        const isFirst = userUnits.length === 0;
        await addUserToUnit(currentUser, selectedUser.uid, unitId, isFirst);
      }
      await loadUserRelations(selectedUser.uid);
    } catch (e) {
      console.error(e);
    } finally {
      setProcessing(false);
    }
  };

  const handleSetPrimary = async (unitId: string) => {
    if (!currentUser || !selectedUser || processing) return;
    setProcessing(true);
    try {
      await addUserToUnit(currentUser, selectedUser.uid, unitId, true);
      await loadUserRelations(selectedUser.uid);
    } finally {
      setProcessing(false);
    }
  };

  // --- MINISTRY LOGIC ---
  const handleToggleMinistry = async (ministryId: string, currentMembership?: MinistryMembership) => {
    if (!currentUser || !selectedUser || processing) return;
    setProcessing(true);
    try {
      if (currentMembership) {
        await removeUserFromMinistry(currentUser, currentMembership.id);
      } else {
        await addUserToMinistry(currentUser, selectedUser.uid, ministryId);
      }
      await loadUserRelations(selectedUser.uid);
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleFunction = async (membership: MinistryMembership, funcKey: keyof MinistryFunctions) => {
    if (!currentUser || !selectedUser) return;
    
    const currentFunctions = membership.functions || {};
    const newFunctions = {
      ...currentFunctions,
      [funcKey]: !currentFunctions[funcKey]
    };

    // Optimistic Update
    setUserMinistries(prev => prev.map(m => m.id === membership.id ? { ...m, functions: newFunctions } : m));

    try {
      await updateMinistryMembership(currentUser, membership.id, newFunctions);
    } catch (e) {
      console.error(e);
      // Revert on error
      setUserMinistries(prev => prev.map(m => m.id === membership.id ? membership : m));
    }
  };

  // --- UI HELPERS ---
  const getUnitName = (id: string) => units.find(u => u.id === id)?.name || id;

  const filteredUsers = users.filter(u => 
    (u.displayName?.toLowerCase() || '').includes(search.toLowerCase()) ||
    (u.email?.toLowerCase() || '').includes(search.toLowerCase())
  );
  
  const paginatedUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  // Group ministries by unit for the Sheet UI
  const ministriesByUnit = ministries.reduce((acc, m) => {
    const scope = m.unitScope || 'GLOBAL';
    if (!acc[scope]) acc[scope] = [];
    acc[scope].push(m);
    return acc;
  }, {} as Record<string, Ministry[]>);

  const functionOptions = [
    { key: 'musician', label: 'Músico', icon: Music },
    { key: 'vocalist', label: 'Vocal', icon: Mic2 },
    { key: 'instrumentalist', label: 'Instrumentista', icon: Music },
    { key: 'soundTech', label: 'Sonoplastia', icon: Radio },
    { key: 'leader', label: 'Liderança Local', icon: Star },
  ];

  return (
    <div className="space-y-6 md:space-y-12">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6">
        <div>
          <span className="text-[9px] md:text-[10px] font-black text-primary uppercase tracking-extreme block mb-2">Diretório de Membros</span>
          <h1 className="text-3xl md:text-5xl font-display font-black text-white uppercase tracking-tighter">Gestão de <span className="text-slate-700">Pessoas</span></h1>
        </div>
      </div>

      <Card className="p-0 border-white/5 overflow-hidden flex flex-col min-h-[600px]">
        <div className="p-4 md:p-8 border-b border-white/5 flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input 
              placeholder="BUSCAR NO DIRETÓRIO..." 
              className="pl-12 h-14 md:h-16"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left">
            <thead className="bg-white/[0.01]">
              <tr className="border-b border-white/5">
                <th className="px-10 py-6 text-[10px] font-black text-slate-500 uppercase tracking-extreme">Membro</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-500 uppercase tracking-extreme">Vínculos (Unidades)</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-500 uppercase tracking-extreme">Atuação (Ministérios)</th>
                <th className="px-6 py-6 text-[10px] font-black text-slate-500 uppercase tracking-extreme text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {paginatedUsers.map((user) => {
                const uMemberships = allUnitMemberships[user.uid] || [];
                const mMemberships = allMinistryMemberships[user.uid] || [];

                return (
                  <tr key={user.uid} className="hover:bg-white/[0.02]">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-5">
                        <div className="w-12 h-12 rounded-2xl bg-brand-900 border border-white/5 flex items-center justify-center text-primary font-display font-black text-lg">
                          {user.displayName?.[0] || 'U'}
                        </div>
                        <div>
                           <div className="font-bold text-white text-sm">{user.displayName}</div>
                           <div className="text-[9px] text-slate-600 font-black uppercase tracking-widest mt-1">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-6">
                      <div className="flex flex-wrap gap-2">
                         {uMemberships.length > 0 ? uMemberships.map(m => (
                           <Badge key={m.id} variant={m.isPrimary ? 'warning' : 'outline'} className="gap-1">
                             {m.isPrimary && <Star className="w-2 h-2 fill-current" />}
                             {getUnitName(m.unitId)}
                           </Badge>
                         )) : <span className="text-slate-600 text-[10px] font-bold">-</span>}
                      </div>
                    </td>
                    <td className="px-6 py-6">
                      <div className="flex flex-wrap gap-2">
                        {mMemberships.length > 0 ? (
                           <>
                             <Badge variant="default">{mMemberships.length} ministérios</Badge>
                           </>
                        ) : <span className="text-slate-600 text-[10px] font-bold">-</span>}
                      </div>
                    </td>
                    <td className="px-6 py-6 text-right">
                      <button onClick={() => setSelectedUser(user)} className="h-10 w-10 bg-white/5 rounded-xl flex items-center justify-center text-slate-500 hover:text-primary hover:bg-white/10 ml-auto transition-all">
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Sheet isOpen={!!selectedUser} onClose={() => setSelectedUser(null)} title="Gerenciar Membro">
        {selectedUser && (
          <div className="space-y-10">
            {/* Header */}
            <div className="bg-white/5 p-6 rounded-3xl border border-white/5 flex items-center gap-6">
               <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center text-brand-950 font-black text-2xl">
                 {selectedUser.displayName?.[0]}
               </div>
               <div>
                 <h3 className="font-display font-black text-xl text-white">{selectedUser.displayName}</h3>
                 <p className="text-xs text-slate-500 font-bold tracking-wide">{selectedUser.email}</p>
                 <div className="flex items-center gap-2 mt-2">
                    <Badge variant="outline">ID: {selectedUser.uid.substring(0,6)}</Badge>
                 </div>
               </div>
            </div>

            {loadingRelations ? (
              <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>
            ) : (
              <>
                {/* UNIDADES (Memberships) */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    <h4 className="text-[10px] font-black text-white uppercase tracking-extreme">Vínculos de Unidade</h4>
                  </div>
                  
                  <div className="space-y-2">
                    {units.map(unit => {
                      const membership = userUnits.find(m => m.unitId === unit.id);
                      const isMember = !!membership;
                      const isPrimary = membership?.isPrimary;

                      return (
                        <div key={unit.id} className={cn(
                          "flex items-center justify-between p-4 rounded-2xl border transition-all",
                          isMember ? "bg-white/[0.04] border-primary/30" : "bg-transparent border-white/5 opacity-60 hover:opacity-100"
                        )}>
                          <div className="flex items-center gap-3">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center transition-colors", isMember ? "bg-primary text-brand-950" : "bg-white/5 text-slate-500")}>
                               <Building2 className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="text-sm font-bold text-white">{unit.name}</div>
                              <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">{unit.city}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4">
                            {isMember && (
                              <button 
                                onClick={() => handleSetPrimary(unit.id)}
                                disabled={!isMaster || processing}
                                className={cn("transition-all hover:scale-110", isPrimary ? "text-primary" : "text-slate-600 hover:text-yellow-500")}
                                title={isPrimary ? "Unidade Primária" : "Tornar Primária"}
                              >
                                <Star className={cn("w-5 h-5", isPrimary && "fill-current")} />
                              </button>
                            )}
                            <Switch 
                              checked={isMember} 
                              onCheckedChange={() => isMaster ? handleToggleUnit(unit.id, membership) : alert("Apenas Admin Master pode alterar vínculos.")}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* MINISTÉRIOS (Memberships) */}
                <div className="space-y-6 pt-6 border-t border-white/5">
                   <div className="flex items-center gap-2 mb-2">
                    <Layers className="w-4 h-4 text-primary" />
                    <h4 className="text-[10px] font-black text-white uppercase tracking-extreme">Atuação Ministerial</h4>
                  </div>

                  {Object.keys(ministriesByUnit).sort().map(scopeId => {
                     const scopeName = scopeId === 'GLOBAL' ? 'Global / Nacional' : getUnitName(scopeId);
                     const scopeMinistries = ministriesByUnit[scopeId];

                     return (
                       <div key={scopeId} className="space-y-3">
                          <h5 className="text-[9px] font-black text-slate-500 uppercase tracking-widest pl-1">{scopeName}</h5>
                          <div className="grid grid-cols-1 gap-2">
                             {scopeMinistries.map(min => {
                               const membership = userMinistries.find(m => m.ministryId === min.id);
                               const isMember = !!membership;
                               const isExpanded = expandedMinistryId === min.id;
                               const functions = membership?.functions || {};
                               const activeFunctionsCount = Object.values(functions).filter(Boolean).length;

                               return (
                                 <div 
                                    key={min.id} 
                                    className={cn(
                                      "rounded-xl border transition-all overflow-hidden",
                                      isMember ? "bg-blue-500/5 border-blue-500/20" : "bg-transparent border-white/5"
                                    )}
                                 >
                                    <div 
                                      className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/5"
                                      onClick={() => {
                                        if (!isMember) {
                                          if (isMaster) handleToggleMinistry(min.id, membership);
                                        } else {
                                          setExpandedMinistryId(isExpanded ? null : min.id);
                                        }
                                      }}
                                    >
                                      <div className="flex items-center gap-3">
                                        {isMember ? <CheckCircle2 className="w-4 h-4 text-blue-400" /> : <div className="w-4 h-4 rounded-full border border-slate-600" />}
                                        <div>
                                           <span className={cn("text-xs font-bold uppercase tracking-wide block", isMember ? "text-blue-100" : "text-slate-400")}>{min.name}</span>
                                           {isMember && activeFunctionsCount > 0 && (
                                              <span className="text-[8px] text-blue-300/70 font-bold uppercase tracking-widest">{activeFunctionsCount} funções ativas</span>
                                           )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        {min.category && <Badge variant="outline" className="text-[8px] opacity-50">{min.category}</Badge>}
                                        {isMember && <Settings className="w-3 h-3 text-slate-600" />}
                                      </div>
                                    </div>

                                    {/* Function Toggles (Expanded) */}
                                    {isMember && isExpanded && (
                                      <div className="p-4 border-t border-blue-500/10 bg-black/20 space-y-3 animate-in slide-in-from-top-2 duration-200">
                                         <div className="flex items-center justify-between mb-2">
                                            <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Funções Específicas</span>
                                            <button 
                                              onClick={(e) => { e.stopPropagation(); isMaster ? handleToggleMinistry(min.id, membership) : alert("Restrito"); }}
                                              className="text-[8px] text-rose-400 hover:text-rose-300 uppercase font-bold flex items-center gap-1"
                                            >
                                              <Trash2 className="w-3 h-3" /> Remover do Ministério
                                            </button>
                                         </div>
                                         <div className="grid grid-cols-2 gap-2">
                                            {functionOptions.map(opt => (
                                              <button
                                                key={opt.key}
                                                onClick={() => isMaster ? handleToggleFunction(membership, opt.key as keyof MinistryFunctions) : alert("Restrito")}
                                                className={cn(
                                                  "flex items-center gap-2 p-2 rounded-lg border transition-all text-left",
                                                  functions[opt.key as keyof MinistryFunctions] 
                                                    ? "bg-blue-500/20 border-blue-500/30 text-blue-200" 
                                                    : "bg-white/5 border-white/5 text-slate-500 hover:bg-white/10"
                                                )}
                                              >
                                                <opt.icon className="w-3 h-3" />
                                                <span className="text-[9px] font-bold uppercase tracking-wider">{opt.label}</span>
                                              </button>
                                            ))}
                                         </div>
                                      </div>
                                    )}
                                 </div>
                               )
                             })}
                          </div>
                       </div>
                     )
                  })}
                </div>

                {!isMaster && (
                   <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center gap-3">
                      <ShieldAlert className="w-5 h-5 text-rose-500" />
                      <p className="text-xs text-rose-200 font-medium">Você está em modo de visualização. Contate um Master Admin para alterar vínculos.</p>
                   </div>
                )}
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default function Page() { return null; }
