import React from 'react';
import { ArrowRight, Lock, ShieldCheck, Sparkles } from 'lucide-react';

interface SetupScreenProps {
  onEnterPreview: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({ onEnterPreview }) => {
  return (
    <div className="min-h-dvh w-full bg-neutral-50 dark:bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-[440px] bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-neutral-800 rounded-3xl p-7 shadow-xl shadow-black/5 dark:shadow-none">
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl ig-gradient-bg flex items-center justify-center shadow-lg shadow-pink-500/20 mb-4">
            <Lock className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Nannu Private Space
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5">
            Backend environment keys are not connected yet.
          </p>
        </div>

        <div className="mt-6 space-y-2.5 text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-[#161616] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4">
          <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Quick 3-step live setup (100% Free)</span>
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-neutral-500 dark:text-neutral-400">
            <li>Create a free Supabase project & run <code className="px-1 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800">supabase/schema.sql</code>.</li>
            <li>Create only your 2 authorized user accounts (disable public signup).</li>
            <li>Set <code className="px-1 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800">VITE_SUPABASE_URL</code> & <code className="px-1 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-800">VITE_SUPABASE_ANON_KEY</code> and deploy!</li>
          </ol>
        </div>

        <button
          type="button"
          onClick={onEnterPreview}
          className="w-full mt-5 py-3 rounded-xl ig-send-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition shadow-md shadow-fuchsia-500/20"
        >
          <Sparkles className="w-4 h-4" />
          <span>Preview Chat UI (Local Demo)</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <p className="mt-2.5 text-[11px] text-center text-neutral-400">
          Preview runs in memory only — no messages leave your browser.
        </p>
      </div>
    </div>
  );
};
