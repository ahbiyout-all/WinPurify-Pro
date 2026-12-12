import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, LogOut, RotateCcw, ShieldCheck, UserPlus, X } from 'lucide-react';
import { LocalAccountProvisionResult } from '../handoverData';
import type { ThemeId } from './HandoverWorkspace';

interface HandoverAccountWizardModalProps {
  theme: ThemeId;
  isOpen: boolean;
  currentOperatorUser: string;
  onClose: () => void;
  onProvisionAccount: (opts: {
    username: string;
    password: string;
    displayName: string;
    makeAdministrator: boolean;
    requirePasswordChangeAtNextLogon: boolean;
  }) => Promise<LocalAccountProvisionResult>;
  onSignOutSession: () => Promise<void>;
}

const RESERVED_NAMES = new Set([
  'administrator',
  'defaultaccount',
  'guest',
  'wdagutilityaccount',
  'system',
  'localservice',
  'networkservice',
  'default',
  'public',
  'all users'
]);

export const HandoverAccountWizardModal: React.FC<HandoverAccountWizardModalProps> = ({
  theme,
  isOpen,
  currentOperatorUser,
  onClose,
  onProvisionAccount,
  onSignOutSession
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [makeAdministrator, setMakeAdministrator] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [forcePwdChange, setForcePwdChange] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<LocalAccountProvisionResult | null>(null);

  const snapshotRef = useRef<{
    username: string;
    displayName: string;
    makeAdministrator: boolean;
    forcePwdChange: boolean;
  } | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      snapshotRef.current = { username, displayName, makeAdministrator, forcePwdChange };
      setStep(1);
      setPassword('');
      setConfirmPassword('');
      setErrorMsg('');
    }
    if (!isOpen && wasOpenRef.current) {
      setPassword('');
      setConfirmPassword('');
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, username, displayName, makeAdministrator, forcePwdChange]);

  const tokens = useMemo(() => {
    if (theme === 'white') {
      return {
        surface: 'bg-white border-slate-200 text-slate-900',
        surfaceSub: 'bg-slate-50 border-slate-200 text-slate-800',
        rowBorder: 'border-slate-200',
        muted: 'text-slate-500',
        input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400',
        btnSecondary: 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800',
        accentBlue: 'text-blue-700',
        accentGreen: 'text-emerald-700',
        accentRed: 'text-rose-700'
      };
    }
    if (theme === 'beige') {
      return {
        surface: 'bg-[#FCFBF8] border-[#E6DFD3] text-[#2D241E]',
        surfaceSub: 'bg-[#F5F0E6] border-[#E6DFD3] text-[#2D241E]',
        rowBorder: 'border-[#E6DFD3]',
        muted: 'text-[#6E6055]',
        input: 'bg-[#FCFBF8] border-[#D6CEC0] text-[#2D241E] placeholder:text-[#8C7E72]',
        btnSecondary: 'bg-[#FCFBF8] hover:bg-[#EFE9DC] border-[#D6CEC0] text-[#2D241E]',
        accentBlue: 'text-[#0369A1]',
        accentGreen: 'text-[#15803D]',
        accentRed: 'text-[#BE123C]'
      };
    }
    if (theme === 'gray') {
      return {
        surface: 'bg-[#282F3A] border-[#3D4756] text-slate-100',
        surfaceSub: 'bg-[#1E232B] border-[#3D4756] text-slate-200',
        rowBorder: 'border-[#3D4756]',
        muted: 'text-slate-400',
        input: 'bg-[#1E232B] border-[#4B5563] text-slate-100 placeholder:text-slate-400',
        btnSecondary: 'bg-[#1E232B] hover:bg-[#323B49] border-[#4B5563] text-slate-200',
        accentBlue: 'text-sky-400',
        accentGreen: 'text-emerald-400',
        accentRed: 'text-rose-400'
      };
    }
    return {
      surface: 'bg-[#0F172A] border-[#1E293B] text-slate-100',
      surfaceSub: 'bg-[#0B1120] border-[#1E293B] text-slate-200',
      rowBorder: 'border-[#1E293B]',
      muted: 'text-slate-400',
      input: 'bg-[#0B1120] border-[#334155] text-slate-100 placeholder:text-slate-500',
      btnSecondary: 'bg-[#1E293B] hover:bg-[#334155] border-[#334155] text-slate-200',
      accentBlue: 'text-sky-400',
      accentGreen: 'text-emerald-400',
      accentRed: 'text-rose-400'
    };
  }, [theme]);

  if (!isOpen) return null;

  const handleCloseCancel = () => {
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    if (step < 3 && snapshotRef.current) {
      setUsername(snapshotRef.current.username);
      setDisplayName(snapshotRef.current.displayName);
      setMakeAdministrator(snapshotRef.current.makeAdministrator);
      setForcePwdChange(snapshotRef.current.forcePwdChange);
    }
    onClose();
  };

  const handleResetDefaults = () => {
    setUsername('');
    setDisplayName('');
    setMakeAdministrator(false);
    setForcePwdChange(true);
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setResult(null);
    setStep(1);
  };

  const applyQuickRolePreset = (role: 'newstaff' | 'standard' | 'repair' | 'admin') => {
    setErrorMsg('');
    if (role === 'standard') {
      setUsername('User');
      setDisplayName('Standard User');
      setMakeAdministrator(false);
      setForcePwdChange(false);
    } else if (role === 'repair') {
      setUsername('Customer');
      setDisplayName('Customer Account');
      setMakeAdministrator(true);
      setForcePwdChange(true);
    } else if (role === 'admin') {
      setUsername('ITAdmin');
      setDisplayName('IT Administrator');
      setMakeAdministrator(true);
      setForcePwdChange(true);
    } else {
      setUsername('NewStaff');
      setDisplayName('New Employee');
      setMakeAdministrator(false);
      setForcePwdChange(true);
    }
  };

  const handleNextStep = () => {
    const trimmed = username.trim();
    if (!/^[a-zA-Z0-9._-]{2,20}$/.test(trimmed) || trimmed.endsWith('.')) {
      setErrorMsg('계정 이름은 영문·숫자·밑줄(_)·하이픈(-)·점(.) 조합 2~20자여야 합니다.');
      return;
    }
    if (RESERVED_NAMES.has(trimmed.toLowerCase()) || trimmed.toLowerCase() === currentOperatorUser.toLowerCase()) {
      setErrorMsg(`현재 로그인 계정('${currentOperatorUser}')이거나 Windows 예약 이름은 사용할 수 없습니다.`);
      return;
    }
    setErrorMsg('');
    setStep(2);
  };

  const handleProvision = async () => {
    if (isSubmitting) return;
    if (password.length < 6 || password.length > 127 || /[\r\n\0]/.test(password)) {
      setErrorMsg('임시 비밀번호는 6~127자 범위여야 하며 줄바꿈이나 제어 문자를 포함할 수 없습니다.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('임시 비밀번호 확인 입력이 일치하지 않습니다.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg('');
    const transientPassword = password;
    setPassword('');
    setConfirmPassword('');

    try {
      const res = await onProvisionAccount({
        username: username.trim(),
        password: transientPassword,
        displayName: displayName.trim(),
        makeAdministrator,
        requirePasswordChangeAtNextLogon: forcePwdChange
      });
      setResult(res);
      if (res.success) {
        setStep(3);
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className={`w-full max-w-lg border rounded-xl overflow-hidden ${tokens.surface}`}>
        <div className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-sky-500 shrink-0" />
            <div>
              <h3 className="text-base font-semibold">새 사용자 계정 생성 및 안전 전환 마법사</h3>
              <p className={`text-xs ${tokens.muted}`}>
                Step {step} / 3 · 현재 계정(<span className="font-mono font-semibold">{currentOperatorUser}</span>) 유지
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseCancel}
            className={`p-1.5 rounded border cursor-pointer ${tokens.btnSecondary}`}
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className={`border rounded-lg px-3.5 py-2.5 ${tokens.surfaceSub}`}>
            <span className={tokens.muted}>계정 보존 원칙: </span>
            <span>
              현재 로그인 계정(<span className={`font-mono font-semibold ${tokens.accentGreen}`}>{currentOperatorUser}</span>)은
              삭제되지 않으며, 원하실 때만 새 Windows 로컬 계정을 추가로 준비할 수 있습니다.
            </span>
          </div>

          {errorMsg && (
            <div className={`border border-rose-500/50 rounded-lg px-3.5 py-2.5 ${tokens.accentRed}`}>
              {errorMsg}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div>
                <div className={`text-[11px] font-semibold mb-1.5 ${tokens.muted}`}>
                  빠른 역할 템플릿 선택 (선택 사항)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'newstaff', label: '신입사원 (NewStaff)' },
                    { id: 'standard', label: '일반 표준 (User)' },
                    { id: 'repair', label: '고객 인도 (Customer)' },
                    { id: 'admin', label: '사내 IT관리 (ITAdmin)' }
                  ].map(presetBtn => (
                    <button
                      key={presetBtn.id}
                      type="button"
                      onClick={() => applyQuickRolePreset(presetBtn.id as 'newstaff' | 'standard' | 'repair' | 'admin')}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${tokens.btnSecondary}`}
                    >
                      {presetBtn.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={`block mb-1 font-semibold ${tokens.muted}`}>
                  새 Windows 계정 이름 (영문·숫자·._- 2~20자)
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="예: new_staff01"
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-mono focus:outline-none ${tokens.input}`}
                />
              </div>
              <div>
                <label className={`block mb-1 font-semibold ${tokens.muted}`}>
                  표시 이름 (선택)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="예: 신규 입사자 / Lab User"
                  className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none ${tokens.input}`}
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={makeAdministrator}
                  onChange={e => setMakeAdministrator(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>관리자 그룹(Administrators) 권한 부여 (미선택 시 일반 표준 사용자)</span>
              </label>
              <p className={`text-[11px] ${tokens.muted}`}>
                생성된 계정은 첫 로그인 시 <span className="font-mono">C:\Users\Default</span> 클린 템플릿 환경을 자동으로 상속받습니다.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className={`border rounded-lg p-3 space-y-1 ${tokens.surfaceSub}`}>
                <div className="flex justify-between">
                  <span className={tokens.muted}>생성 대상 계정</span>
                  <span className="font-mono font-semibold">{username.trim()}</span>
                </div>
                <div className="flex justify-between">
                  <span className={tokens.muted}>계정 권한</span>
                  <span className={`font-semibold ${tokens.accentBlue}`}>
                    {makeAdministrator ? '로컬 관리자 (Administrators)' : '표준 사용자 (Standard User)'}
                  </span>
                </div>
              </div>

              <div>
                <label className={`block mb-1 font-semibold ${tokens.muted}`}>
                  임시 로그인 암호 (6자 이상 · 인증서/로그/디스크에 저장되지 않음)
                </label>
                <div className="relative">
                  <KeyRound className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${tokens.muted}`} />
                  <input
                    type="password"
                    value={password}
                    autoComplete="new-password"
                    onChange={e => setPassword(e.target.value)}
                    placeholder="새 사용자 초기 암호 입력"
                    className={`w-full pl-8 pr-3 py-2 rounded-lg border text-xs focus:outline-none ${tokens.input}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block mb-1 font-semibold ${tokens.muted}`}>
                  임시 로그인 암호 확인
                </label>
                <div className="relative">
                  <KeyRound className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${tokens.muted}`} />
                  <input
                    type="password"
                    value={confirmPassword}
                    autoComplete="new-password"
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="비밀번호 재입력"
                    className={`w-full pl-8 pr-3 py-2 rounded-lg border text-xs focus:outline-none ${tokens.input}`}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={forcePwdChange}
                  onChange={e => setForcePwdChange(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-sky-600"
                />
                <span>새 사용자가 첫 로그인 시 비밀번호를 직접 변경하도록 필수 적용</span>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className={`border border-emerald-500/40 rounded-lg p-3.5 space-y-1.5 ${tokens.surfaceSub}`}>
                <div className={`flex items-center gap-2 font-semibold ${tokens.accentGreen}`}>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>새 로컬 사용자 계정 준비 완료</span>
                </div>
                <p className="leading-relaxed">
                  {result?.message || `새 계정 '${username.trim()}'이(가) 생성되었습니다.`}
                </p>
              </div>
              <p className={`leading-relaxed ${tokens.muted}`}>
                권장 전환 순서: ① 초기화 전이라면 창을 닫고 '드라이런 및 클린 초기화' 실행 → ② 아래 'Windows 로그아웃하여 계정 전환' 클릭 후 새 계정으로 로그인
              </p>
            </div>
          )}
        </div>

        <div className={`px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-2 ${tokens.rowBorder} ${tokens.surfaceSub}`}>
          <span className={`inline-flex items-center gap-1.5 text-[11px] ${tokens.muted}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>암호 비저장·비로깅 보안 원칙 준수</span>
          </span>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>기본값 복원</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseCancel}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${tokens.btnSecondary}`}
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                >
                  다음 단계 (암호 설정)
                </button>
              </>
            )}

            {step === 2 && (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setErrorMsg('');
                    setStep(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 ${tokens.btnSecondary}`}
                >
                  이전
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleCloseCancel}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-45 ${tokens.btnSecondary}`}
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleProvision()}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  {isSubmitting ? '계정 생성 중...' : '새 계정 안전 생성 실행'}
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <button
                  type="button"
                  onClick={() => void onSignOutSession()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Windows 로그아웃하여 계정 전환</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseCancel}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                >
                  완료 (닫기)
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
