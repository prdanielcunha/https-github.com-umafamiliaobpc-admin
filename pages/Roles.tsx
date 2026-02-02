
import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge, Sheet } from '../components/ui';
import { Briefcase, Plus, Trash2, Loader2, CheckSquare, Square } from 'lucide-react';
import { fetchOrgRoles, createOrgRole, deleteOrgRole } from '../services/firebase';
import { OrgRole, RoleCategory, ScopeType, SYSTEM_PERMISSIONS } from '../types';
import { useAuth } from '../App';

export const RolesPage = () => {
  const { userProfile } = useAuth();
  const [roles, setRoles] = useState<OrgRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<RoleCategory>('member');
  const [scopeType, setScopeType] = useState<ScopeType>('unit');
  const [permissions, setPermissions] = useState<string[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      setRoles(await fetchOrgRoles());
    } finally {
      setLoading(false);
    }
  };

  const handleOpenCreate = () => {
    setLabel('');
    setCategory('member');
    setScopeType('unit');
    setPermissions([]);
    setIsSheetOpen(true);
  };

  const handleSave = async () => {
    if (!userProfile || !label) return;
    setSubmitting(true);
    try {
      await createOrgRole(userProfile, { label, category, scopeType, permissions });
      await loadData();
      setIsSheetOpen(false);
      setLabel('');
    } catch (e) {
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!userProfile) return;
    if (!confirm("Excluir cargo? Isso não remove as atribuições existentes.")) return;
    await deleteOrgRole(userProfile, id);
    await loadData();
  };

  const togglePermission = (permId: string) => {
    setPermissions(prev => 
      prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]
    );
  };

  const getCategoryColor = (cat: RoleCategory) => {
    switch(cat) {
      case 'board': return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
      case 'pastoral': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'admin': return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
      case 'ministry': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20'; // member
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <span className="text-[10px] font-black text-primary uppercase tracking-extreme block mb-2">Catálogo Organizacional</span>
          <h1 className="text-4xl font-display font-black text-white uppercase tracking-tighter">Cargos & <span className="text-slate-700">Funções</span></h1>
        </div>
        <Button onClick={handleOpenCreate} className="h-14 px-8 flex items-center gap-3">
          <Plus className="w-5 h-5" /> Novo Cargo
        </Button>
      </div>

      <Card className="overflow-hidden min-h-[500px]">
        <div className="p-6 border-b border-white/5 bg-white/[0.02]">
           <div className="grid grid-cols-5 gap-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">
             <div className="col-span-2">Cargo / Label</div>
             <div className="col-span-1 text-center">Categoria</div>
             <div className="col-span-1 text-center">Escopo</div>
             <div className="col-span-1 text-right">Ação</div>
           </div>
        </div>
        <div className="divide-y divide-white/5">
          {roles.map(role => (
            <div key={role.id} className="p-6 grid grid-cols-5 gap-4 items-center hover:bg-white/[0.01]">
               <div className="col-span-2 font-bold text-white flex flex-col">
                 <div className="flex items-center gap-3">
                   <Briefcase className="w-4 h-4 text-slate-600" /> {role.label}
                 </div>
                 {role.permissions && role.permissions.length > 0 && (
                   <div className="pl-7 mt-1 text-[9px] text-slate-500 truncate max-w-xs">
                     Permissões: {role.permissions.length} ativas
                   </div>
                 )}
               </div>
               <div className="text-center">
                 <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide border ${getCategoryColor(role.category)}`}>
                   {role.category}
                 </span>
               </div>
               <div className="text-center">
                 <Badge variant="outline">{role.scopeType.toUpperCase()}</Badge>
               </div>
               <div className="text-right">
                 <button onClick={() => handleDelete(role.id)} className="text-slate-600 hover:text-rose-500 transition-colors">
                   <Trash2 className="w-4 h-4" />
                 </button>
               </div>
            </div>
          ))}
          {!loading && roles.length === 0 && (
             <div className="p-12 text-center text-slate-600 text-xs uppercase font-bold tracking-widest">Nenhum cargo definido.</div>
          )}
        </div>
      </Card>

      <Sheet isOpen={isSheetOpen} onClose={() => setIsSheetOpen(false)} title="Novo Cargo">
        <div className="space-y-6">
          <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Nome do Cargo</label>
             <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="Ex: Tesoureiro" />
          </div>
          
          <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Categoria</label>
             <select 
               value={category} 
               onChange={e => setCategory(e.target.value as any)}
               className="w-full h-14 rounded-2xl border border-white/10 bg-brand-950 px-5 text-sm text-white font-bold"
             >
               <option value="member">Membro / Geral</option>
               <option value="ministry">Ministerial (Liderança)</option>
               <option value="pastoral">Eclesiástico / Pastoral</option>
               <option value="board">Diretoria Estatutária</option>
               <option value="admin">Acesso Sistema (Admin)</option>
             </select>
          </div>
          
          <div className="space-y-2">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Tipo de Escopo</label>
             <select 
               value={scopeType} 
               onChange={e => setScopeType(e.target.value as any)}
               className="w-full h-14 rounded-2xl border border-white/10 bg-brand-950 px-5 text-sm text-white font-bold"
             >
               <option value="unit">Local (Unidade)</option>
               <option value="global">Global (Rede)</option>
               <option value="ministry">Ministério Específico</option>
             </select>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/5">
             <label className="text-[9px] font-black text-slate-600 uppercase tracking-extreme ml-1">Permissões de Acesso (Sistema)</label>
             <div className="space-y-2 bg-brand-900/50 p-4 rounded-2xl border border-white/5">
               {SYSTEM_PERMISSIONS.map(perm => (
                 <div key={perm.id} 
                      onClick={() => togglePermission(perm.id)}
                      className="flex items-center gap-3 cursor-pointer hover:bg-white/5 p-2 rounded-lg transition-colors"
                 >
                   {permissions.includes(perm.id) ? (
                     <CheckSquare className="w-4 h-4 text-primary" />
                   ) : (
                     <Square className="w-4 h-4 text-slate-600" />
                   )}
                   <span className="text-xs text-slate-300 font-medium">{perm.label}</span>
                 </div>
               ))}
             </div>
          </div>

          <div className="pt-8 border-t border-white/5">
             <Button onClick={handleSave} disabled={submitting} className="w-full h-16">{submitting ? <Loader2 className="animate-spin" /> : 'CRIAR CARGO'}</Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
};

export default function Page() { return null; }
