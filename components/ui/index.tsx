
import React, { ButtonHTMLAttributes, InputHTMLAttributes, forwardRef, useState } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- BUTTON ---
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants = {
      primary: 'bg-primary text-brand-950 font-black shadow-xl shadow-primary/20 hover:shadow-primary/30 active:scale-95 transition-all duration-200 tracking-extreme uppercase border-none',
      secondary: 'bg-white/5 text-white border border-white/10 hover:bg-white/10 backdrop-blur-md font-bold tracking-widest uppercase active:scale-95 transition-all',
      ghost: 'bg-transparent text-slate-400 hover:bg-white/5 hover:text-white font-bold tracking-widest uppercase transition-colors',
      outline: 'bg-transparent border border-white/15 text-slate-200 hover:border-primary/50 hover:text-white transition-all uppercase tracking-widest font-bold',
      danger: 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 font-bold tracking-widest uppercase'
    };
    
    const sizes = {
      sm: 'h-10 px-4 text-[9px]',
      md: 'h-12 md:h-14 px-6 md:px-8 text-[9px] md:text-[11px]',
      lg: 'h-14 md:h-16 px-8 md:px-10 text-[10px] md:text-[12px]',
      icon: 'h-10 w-10 md:h-12 md:w-12 p-2 flex items-center justify-center'
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-30 disabled:cursor-not-allowed select-none',
          variant === 'primary' ? 'rounded-full' : 'rounded-xl md:rounded-2xl',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

// --- CARD ---
export const Card = ({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("glass-card rounded-[20px] md:rounded-[24px] shadow-2xl shadow-black/40", className)} {...props}>
    {children}
  </div>
);

// --- INPUT ---
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-12 md:h-14 w-full rounded-xl md:rounded-2xl border border-white/10 bg-brand-950/50 px-5 md:px-6 py-3 text-xs md:text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all placeholder:text-slate-700 font-bold",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

// --- BADGE ---
export const Badge = ({ children, variant = 'default', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { children?: React.ReactNode, variant?: 'default' | 'success' | 'warning' | 'outline', className?: string }) => {
  const styles = {
    default: "bg-white/5 text-slate-300 border border-white/10",
    success: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30",
    warning: "bg-primary/10 text-primary border border-primary/30",
    outline: "border border-white/10 text-slate-500"
  };
  return (
    <span className={cn("inline-flex items-center rounded-lg px-2 md:px-3 py-1 text-[8px] md:text-[9px] font-black uppercase tracking-extreme transition-colors backdrop-blur-md", styles[variant], className)} {...props}>
      {children}
    </span>
  );
};

// --- SWITCH ---
export const Switch = ({ checked, onCheckedChange, disabled }: { checked: boolean; onCheckedChange: (c: boolean) => void; disabled?: boolean }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onCheckedChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-10 md:h-7 md:w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-1 focus:ring-offset-brand-950",
      checked ? "bg-primary" : "bg-white/10",
      disabled && "opacity-50 cursor-not-allowed"
    )}
  >
    <span
      className={cn(
        "pointer-events-none block h-5 w-5 md:h-6 md:w-6 rounded-full bg-white shadow-xl transition-transform",
        checked ? "translate-x-4 md:translate-x-5" : "translate-x-0"
      )}
    />
  </button>
);

// --- TOOLTIP ---
export const Tooltip = ({ text, children }: { text: string; children?: React.ReactNode }) => {
  const [visible, setVisible] = useState(false);
  
  // Toggle visibility on click for mobile support
  const toggle = () => setVisible(prev => !prev);

  return (
    <div 
      className="relative inline-block" 
      onMouseEnter={() => setVisible(true)} 
      onMouseLeave={() => setVisible(false)}
      onClick={toggle}
    >
      {children}
      {visible && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-48 md:w-56 p-3 bg-brand-950 border border-white/10 rounded-xl shadow-2xl z-[60] animate-in fade-in slide-in-from-bottom-2 duration-200 pointer-events-none">
          <p className="text-[9px] md:text-[10px] font-medium text-slate-300 leading-relaxed text-center italic">
            {text}
          </p>
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-[6px] border-transparent border-t-white/10" />
        </div>
      )}
    </div>
  );
};

// --- SHEET (Slide Over) ---
import { X } from 'lucide-react';

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  children?: React.ReactNode;
  title?: string;
}

export const Sheet = ({ isOpen, onClose, children, title }: SheetProps) => {
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div 
        className="absolute inset-0 bg-brand-950/80 backdrop-blur-md transition-opacity" 
        onClick={onClose}
      />
      <div className="relative w-[90vw] md:w-full max-w-[280px] sm:max-w-lg bg-brand-950 border-l border-white/5 h-full shadow-2xl p-6 md:p-8 overflow-y-auto animate-in slide-in-from-right duration-500">
        <div className="flex items-center justify-between mb-8 md:mb-12 sticky top-0 bg-brand-950/95 backdrop-blur py-2 z-10">
          <h2 className="text-xl md:text-3xl font-display font-black uppercase tracking-tighter text-white truncate max-w-[200px]">{title}</h2>
          <button onClick={onClose} className="p-2 md:p-3 hover:bg-white/5 rounded-full transition-colors text-slate-500 hover:text-white shrink-0">
            <X className="w-5 h-5 md:w-6 h-6" />
          </button>
        </div>
        <div className="pb-10">
          {children}
        </div>
      </div>
    </div>
  );
};