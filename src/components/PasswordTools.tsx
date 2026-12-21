import { useState } from 'react';
import { KeyRound, X, ShieldCheck } from 'lucide-react';
import { SERVER_BASE_URL, getServerHeaders } from '../utils/apiConfig';
import { supabase } from '../utils/supabase/client';
import { MEMBER_EMAIL_DOMAIN, isValidUsername } from '../utils/authMapping';

const inputCls =
  'w-full h-11 px-4 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-800 placeholder-gray-400 outline-none focus:bg-white focus:border-[#1e6b73] transition-colors';

/**
 * 관리자용 — 학생 아이디 계정의 비밀번호를 새로 지정.
 * 아이디 계정은 합성 이메일이라 메일 재설정이 불가능해 관리자가 직접 바꾼다.
 * 관리자 키(ADMIN_RESET_KEY)는 서버에만 저장되고, 여기서는 입력만 받는다(저장 안 함).
 */
export function AdminPasswordReset() {
  const [username, setUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const submit = async () => {
    setResult(null);
    if (!isValidUsername(username)) return setResult({ ok: false, msg: '아이디는 영문/숫자/밑줄 3~20자예요.' });
    if (newPassword.length < 6) return setResult({ ok: false, msg: '새 비밀번호는 6자 이상이어야 해요.' });
    if (!adminKey) return setResult({ ok: false, msg: '관리자 키를 입력해 주세요.' });
    setBusy(true);
    try {
      const res = await fetch(`${SERVER_BASE_URL}/admin/users/reset-password`, {
        method: 'POST',
        headers: { ...getServerHeaders(), 'Content-Type': 'application/json', 'x-admin-key': adminKey },
        body: JSON.stringify({ username: username.trim().toLowerCase(), newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setResult({ ok: false, msg: data.error || `재설정 실패 (${res.status})` });
      } else {
        setResult({ ok: true, msg: `'${data.username}' 비밀번호를 바꿨어요. 학생에게 새 비밀번호를 알려주세요.` });
        setNewPassword('');
      }
    } catch {
      setResult({ ok: false, msg: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 max-w-lg">
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="w-5 h-5 text-[#1e6b73]" />
        <h3 className="text-lg font-bold text-gray-900">비밀번호 재설정</h3>
      </div>
      <p className="text-sm text-gray-500 mb-5">
        아이디로 가입한 학생의 비밀번호를 새로 정해요. Google로 가입한 계정은 대상이 아니에요.
      </p>
      <div className="space-y-3">
        <input className={inputCls} placeholder="학생 아이디 (예: student01)" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
        <input className={inputCls} type="password" placeholder="새 비밀번호 (6자 이상)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
        <input className={inputCls} type="password" placeholder="관리자 키" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} autoComplete="off" />
        <button
          onClick={submit}
          disabled={busy}
          className="w-full h-11 rounded-xl bg-[#1e6b73] text-white text-sm font-bold hover:bg-[#185a61] disabled:opacity-60 transition-colors"
        >
          {busy ? '처리 중…' : '비밀번호 바꾸기'}
        </button>
        {result && (
          <p className={`text-sm font-medium ${result.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{result.msg}</p>
        )}
      </div>
    </div>
  );
}

/**
 * 로그인한 사용자 — 본인 비밀번호 변경 (아이디 계정만).
 * Supabase Auth updateUser 로 바로 변경되므로 서버 배포가 필요 없다.
 */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const submit = async () => {
    setResult(null);
    if (pw.length < 6) return setResult({ ok: false, msg: '비밀번호는 6자 이상이어야 해요.' });
    if (pw !== pw2) return setResult({ ok: false, msg: '두 비밀번호가 서로 달라요.' });
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setResult({ ok: false, msg: '로그인 상태가 아니에요. 다시 로그인해 주세요.' }); return; }
      if (!String(user.email || '').endsWith(`@${MEMBER_EMAIL_DOMAIN}`)) {
        setResult({ ok: false, msg: 'Google로 로그인한 계정은 Google에서 비밀번호를 관리해요.' });
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) setResult({ ok: false, msg: '변경 실패: ' + error.message });
      else { setResult({ ok: true, msg: '비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.' }); setPw(''); setPw2(''); }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#005f61]" />
            <h3 className="text-lg font-bold text-gray-900">비밀번호 변경</h3>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600" aria-label="닫기"><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-3">
          <input className={inputCls} type="password" placeholder="새 비밀번호 (6자 이상)" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          <input className={inputCls} type="password" placeholder="새 비밀번호 확인" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password"
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} />
          <button onClick={submit} disabled={busy} className="w-full h-11 rounded-xl bg-[#005f61] text-white text-sm font-bold hover:bg-[#004d56] disabled:opacity-60 transition-colors">
            {busy ? '변경 중…' : '변경하기'}
          </button>
          {result && <p className={`text-sm font-medium ${result.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{result.msg}</p>}
        </div>
      </div>
    </div>
  );
}
