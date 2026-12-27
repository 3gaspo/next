import { SettingsAccount, SettingsTheme, SettingsSignOut, SettingsExport, SettingsReset, SettingsFooter } from '@3gaspo/app-ui/SettingsLayout';
import { GuestAccount } from '@3gaspo/app-ui/GuestAccount';
import { isGuestSession } from '@3gaspo/app-ui/guestSession';
import { ValidatedForm } from '../components/ValidatedForm';
import { HelpSection } from '@3gaspo/app-ui/Tutorial';
import { featureGuide } from '../featureGuide';
import { SettingsSaveFeedback, useSettingsSave } from '@3gaspo/app-ui/SettingsSaveFeedback';
import { SettingsToggle } from '../components/SettingsSwitch';
import { PageHeader } from '../components/PageHeader';
import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../hooks/useData';
import { authProvider, firebaseReady } from '../services/providerFactory';
import { DEFAULT_PRIORITY_SETTINGS, UserSettings } from '../types';
import { downloadTasksAsCSV } from '../lib/export';
import { AnimatePresence } from 'motion/react';
import ResetModal from '../components/ResetModal';
import packageJson from '../../package.json';
import { 
  Settings as SettingsIcon, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ShieldCheck,
  ListOrdered
} from 'lucide-react';


export default function Settings() {
  const { user, settings, updateSettings, tasks, clearHistory, resetAll } = useData();
  const saves = useSettingsSave();
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [authForm, setAuthForm] = useState({ email: '', password: '', isLogin: true, showPass: false, error: '' });

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthForm(f => ({ ...f, error: '' }));
    try {
      if (authForm.isLogin) {
        await authProvider.signIn(authForm.email, authForm.password);
      } else {
        await authProvider.signUp(authForm.email, authForm.password);
      }
    } catch (err: any) {
      setAuthForm(f => ({ ...f, error: err.message || 'Authentication failed' }));
    }
  };

  const handlePriorityChange = (key: keyof typeof settings.priority, val: string) => {
    const num = Number(val);
    if (!isNaN(num)) {
      void saves.save(() => updateSettings({ priority: { [key]: num } }), key);
    }
  };

  const isDarkMode = Boolean(settings.darkMode);
  const isScoresEnabled = Boolean(settings.showScores);

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    return saves.save(() => updateSettings({ darkMode: newMode }), 'theme');
  };

  const toggleShowScores = () => {
    return saves.save(() => updateSettings({ showScores: !isScoresEnabled }), 'scores');
  };

  return (
    <div className="app-page space-y-6">
      <PageHeader title="Settings" devMode={!firebaseReady && !isGuestSession} />
      <SettingsSaveFeedback {...saves} />

      {/* Priority Settings */}
      <section className="ui-section-card bg-ui-section p-8 rounded-[32px] space-y-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="ui-section-title text-[10px] font-black uppercase tracking-widest text-ui-ink/40">Priority Engine</h2>
          <button 
            disabled={saves.saving}
            onClick={() => saves.save(() => updateSettings({ priority: DEFAULT_PRIORITY_SETTINGS }), 'priority-reset')}
            className="ui-compact-control text-[10px] font-black uppercase tracking-widest text-ui-ink/40 hover:text-black dark:hover:text-white"
          >
            Reset
          </button>
        </div>
        <div className="space-y-4">
          <WeightInput label="Deadline weight" value={settings.priority.deadlineWeight} onChange={(v) => handlePriorityChange('deadlineWeight', v)} />
          <WeightInput label="Age weight" value={settings.priority.ageWeight} onChange={(v) => handlePriorityChange('ageWeight', v)} />
          <WeightInput label="Importance weight" value={settings.priority.importanceWeight} onChange={(v) => handlePriorityChange('importanceWeight', v)} />
          <WeightInput label="Duration weight" value={settings.priority.durationWeight} onChange={(v) => handlePriorityChange('durationWeight', v)} />
          <WeightInput label="Effort weight" value={settings.priority.effortWeight} onChange={(v) => handlePriorityChange('effortWeight', v)} />
          <WeightInput label="Appreciation weight" value={settings.priority.appreciationWeight} onChange={(v) => handlePriorityChange('appreciationWeight', v)} />
        </div>
      </section>

      {/* Appearance & Display */}
      <section className="ui-section-card bg-ui-section p-8 rounded-[32px] space-y-4">
        <h2 className="ui-section-title text-[10px] font-black uppercase tracking-widest text-ui-ink/40">Appearance</h2>
        
        <SettingsTheme checked={isDarkMode} disabled={saves.saving} onClick={toggleDarkMode} />

        <SettingsToggle checked={isScoresEnabled} disabled={saves.saving} onClick={toggleShowScores} label="Show Priority Scores" icon={isScoresEnabled ? <Eye size={20} /> : <EyeOff size={20} />} />

        <div className="ui-setting-row bg-ui-surface">
          <div className="flex items-center gap-4">
            <div className="ui-setting-icon">
              <ListOrdered size={20} />
            </div>
            <span className="ui-setting-label">Tasks on Home</span>
          </div>
          <div className="flex items-center gap-2">
            <DraftNumberInput
              type="number" 
              min="1"
              max="50"
              value={settings.maxHomeTasks ?? 3} 
              onValueChange={value => {
                const val = parseInt(value, 10);
                if (!isNaN(val) && val > 0) {
                  void saves.save(() => updateSettings({ maxHomeTasks: val }), 'maxHomeTasks');
                }
              }}
              className="ui-field w-16 bg-ui-section border-none rounded-xl text-center font-black focus:ring-1 focus:ring-black dark:focus:ring-white transition-all text-ui-text p-2"
            />
          </div>
        </div>
      </section>

      {/* Account */}
      {isGuestSession ? <GuestAccount /> : user ? (
        <SettingsAccount email={user.email ?? ""}>
          <SettingsSignOut onClick={() => authProvider.signOut()} />
        </SettingsAccount>
      ) : (
        <section className="ui-section-card bg-ui-section space-y-6">
          <h2 className="ui-section-title">Account</h2>
          <ValidatedForm onSubmit={handleAuth} className="space-y-4">
            <div className="space-y-4 bg-ui-surface p-6 rounded-[24px] shadow-sm">
              <h3 className="ui-item-title font-bold text-lg">{authForm.isLogin ? 'Sign in' : 'Create account'}</h3>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-ui-ink/40" size={18} />
                <input 
                  type="email" 
                  value={authForm.email} 
                  required
                  onChange={e => setAuthForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="Email address"
                  className="ui-field ui-field-leading w-full h-14 pl-12 pr-4 bg-ui-section border-none rounded-2xl focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                />
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-ui-ink/40" size={18} />
                <input 
                  type={authForm.showPass ? 'text' : 'password'} 
                  value={authForm.password} 
                  required
                  onChange={e => setAuthForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="Password"
                  className="ui-field ui-field-leading ui-field-trailing w-full h-14 pl-12 pr-12 bg-ui-section border-none rounded-2xl focus:ring-2 focus:ring-black dark:focus:ring-white transition-all"
                />
                <button 
                  type="button"
                  onClick={() => setAuthForm(f => ({ ...f, showPass: !f.showPass }))}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-ui-ink/40 hover:text-ui-ink/60"
                >
                  {authForm.showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {authForm.error && <p role="alert" className="ui-error text-red-500 text-xs font-bold px-2">{authForm.error}</p>}
              <button 
                type="submit"
                className="ui-button ui-button-primary w-full h-14 bg-ui-primary text-ui-primary-text rounded-2xl font-bold transition-all"
              >
                {authForm.isLogin ? 'Sign In' : 'Create Account'}
              </button>
            </div>
            <button 
              type="button"
              onClick={() => setAuthForm(f => ({ ...f, isLogin: !f.isLogin }))}
              className="w-full text-center text-sm font-bold text-ui-ink/40 hover:text-ui-ink/60 dark:hover:text-ui-ink/70 transition-colors"
            >
              {authForm.isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </ValidatedForm>
        </section>
      )}

      <HelpSection appName="Next" sections={featureGuide} />

      {/* Actions */}
      <section className="ui-section-card bg-ui-section p-8 rounded-[32px] space-y-4">
        <h2 className="ui-section-title text-[10px] font-black uppercase tracking-widest text-ui-ink/40">Actions</h2>
        
        <SettingsExport onClick={() => downloadTasksAsCSV(tasks, settings.priority)} />
        <SettingsReset onClick={() => setIsResetModalOpen(true)} />
      </section>

      <SettingsFooter appName="Next" version={packageJson.version} />

      <AnimatePresence>
        {isResetModalOpen && (
          <ResetModal 
            onClose={() => setIsResetModalOpen(false)} 
            onClearHistory={clearHistory}
            onResetAll={resetAll}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function WeightInput({ label, value, onChange }: { label: string; value: number; onChange: (v: string) => void }) {
  return (
    <div className="ui-setting-row flex items-center justify-between bg-ui-surface p-6 rounded-[24px] shadow-sm">
      <span className="font-bold text-ui-ink/60">{label}</span>
      <DraftNumberInput
        type="number" 
        value={value} 
        onValueChange={onChange}
        className="ui-field w-20 bg-ui-section border-none rounded-xl text-right font-black focus:ring-1 focus:ring-black dark:focus:ring-white transition-all text-ui-text"
      />
    </div>
  );
}

function DraftNumberInput({ value, onValueChange, ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number; onValueChange: (value: string) => void }) {
  const [draft, setDraft] = useState(String(value));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (document.activeElement !== input.current) setDraft(String(value));
  }, [value]);
  return <input {...props} ref={input} value={draft} onChange={event => {
    setDraft(event.target.value);
    onValueChange(event.target.value);
  }} />;
}
