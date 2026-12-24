import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { INTERNAL_DOMAIN } from '../types/fest';
import { PageTopBar } from '../components/CommonUI';

export const StaffAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    prefs,
    strings,
    staffSession,
    staffLoginBanner,
    prefilledStaffUserId,
    signInWithUserId,
    completePasswordChange,
    signOutStaff,
    clearDeniedState,
    clearStaffLoginBanner,
    clearPrefilledStaffUserId,
  } = useFest();

  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [nowMillis, setNowMillis] = useState(Date.now());

  useEffect(() => {
    if (prefs.lockoutUntilMillis <= Date.now()) return;
    const id = window.setInterval(() => setNowMillis(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [prefs.lockoutUntilMillis]);

  useEffect(() => {
    if (prefilledStaffUserId) {
      setUserId(prefilledStaffUserId);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      clearPrefilledStaffUserId();
    }
  }, [prefilledStaffUserId, clearPrefilledStaffUserId]);

  useEffect(() => {
    if (staffSession.kind === 'authenticated' && !staffSession.requiresPasswordChange) {
      navigate('/admin', { replace: true });
    }
  }, [staffSession, navigate]);

  const mustChangePassword = staffSession.kind === 'authenticated' && staffSession.requiresPasswordChange;
  const isLockedOut = prefs.lockoutUntilMillis > nowMillis;
  const remainingSec = Math.max(0, Math.floor((prefs.lockoutUntilMillis - nowMillis) / 1000));
  const displayedError = localError || (staffSession.kind === 'denied' ? staffSession.message : null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearDeniedState();
    clearStaffLoginBanner();
    setIsLoading(true);
    try {
      await signInWithUserId(userId, password);
    } catch (err) {
      setLocalError((err as Error).message || 'Sign in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      await completePasswordChange(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPassword('');
    } catch (err) {
      setLocalError((err as Error).message || 'Failed to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="stack-md">
      <PageTopBar title={mustChangePassword ? strings.set_new_password_title : strings.staff_login_title} />

      <div className="fest-card fest-card-pad stack-md" style={{ maxWidth: 480, width: '100%', margin: '12px auto' }}>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              background: 'var(--primary-container)',
              color: 'var(--on-primary-container)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 10,
            }}
          >
            {mustChangePassword ? <KeyRound size={28} /> : isLockedOut ? <Lock size={28} /> : <ShieldCheck size={28} />}
          </div>
          <h2 className="font-display" style={{ margin: '0 0 6px' }}>
            {mustChangePassword ? strings.set_new_password_title : strings.staff_login_title}
          </h2>
          <p className="muted-text" style={{ margin: 0, fontSize: '0.9rem' }}>
            {mustChangePassword && staffSession.kind === 'authenticated'
              ? `${staffSession.staff.userId}: ${strings.set_new_password_desc}`
              : strings.staff_login_desc}
          </p>
        </div>

        {isLockedOut && (
          <div className="fest-card fest-card-alert fest-card-pad" style={{ fontSize: '0.88rem' }}>
            Too many failed attempts. Please wait {Math.floor(remainingSec / 60)}m {remainingSec % 60}s before retrying.
          </div>
        )}

        {displayedError && (
          <div className="fest-card fest-card-alert fest-card-pad" style={{ fontSize: '0.88rem' }}>
            {displayedError}
          </div>
        )}

        {!displayedError && staffLoginBanner && (
          <div
            className={`fest-card ${staffLoginBanner.isError ? 'fest-card-alert' : 'fest-card-secondary'} fest-card-pad`}
            style={{ fontSize: '0.88rem' }}
          >
            {staffLoginBanner.message}
          </div>
        )}

        {mustChangePassword ? (
          <form onSubmit={handlePasswordChange} className="stack-sm">
            <div>
              <label className="field-label">{strings.new_password_label}</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  className="input-field"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setLocalError(null);
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  style={{ position: 'absolute', right: 4, top: 2 }}
                  onClick={() => setShowNewPassword((v) => !v)}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div>
              <label className="field-label">{strings.confirm_password_label}</label>
              <input
                type={showNewPassword ? 'text' : 'password'}
                className="input-field"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setLocalError(null);
                }}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoading || !newPassword || !confirmPassword}
            >
              {isLoading ? 'Saving…' : strings.save_password_button}
            </button>
            <button type="button" className="btn btn-outline btn-full" onClick={signOutStaff}>
              {strings.logout_button}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignIn} className="stack-sm">
            <div>
              <label className="field-label">{strings.staff_userid_label}</label>
              <input
                type="text"
                className="input-field"
                placeholder={strings.staff_userid_hint}
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  setLocalError(null);
                  clearDeniedState();
                  clearStaffLoginBanner();
                }}
              />
              <div className="muted-text" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                Domain @{INTERNAL_DOMAIN} is added automatically
              </div>
            </div>

            <div>
              <label className="field-label">{strings.staff_password_label}</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
                    clearDeniedState();
                    clearStaffLoginBanner();
                  }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  style={{ position: 'absolute', right: 4, top: 2 }}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={isLoading || isLockedOut || staffSession.kind === 'checking'}
            >
              {isLoading || staffSession.kind === 'checking' ? 'Signing in…' : strings.staff_login_button}
            </button>

            <button type="button" className="btn btn-ghost btn-full" onClick={() => setShowHelp(true)}>
              {strings.forgot_password_help}
            </button>
          </form>
        )}
      </div>

      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Staff Access & Password Reset</h3>
            <p style={{ margin: 0, lineHeight: 1.5 }}>
              Staff accounts are provisioned by the KCC / Kashi Yuva Mahotsav development team using @aiuBHU.internal User IDs.
              Ask the dev team to run the reset script (`admin/reset_password.js`) if you forgot your password or need your
              account created.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setShowHelp(false)}>
              {strings.ok_button}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
