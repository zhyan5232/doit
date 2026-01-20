
import React, { useState, useEffect } from 'react';
import {
  User, ShieldCheck, ArrowRight, Sparkles, Fingerprint,
  Phone, Lock, Eye, EyeOff, CheckCircle2, AlertCircle
} from 'lucide-react';

interface AuthViewProps {
  onLogin: (account: string, pass: string) => void;
  onRegister: (data: { nickname: string; contact: string; password: string }) => Promise<void>;
}

const AuthView: React.FC<AuthViewProps> = ({ onLogin, onRegister }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);

  const [nickname, setNickname] = useState('');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loginAccount, setLoginAccount] = useState('');
  const [loginPass, setLoginPass] = useState('');

  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    let timer: any;
    if (countdown > 0) {
      timer = setInterval(() => setCountdown(prev => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  const handleGetCode = () => {
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!contact.trim()) return alert('请输入手机号');
    if (!phoneRegex.test(contact)) return alert('请输入正确的手机号格式');
    setCountdown(60);
  };

  const isPasswordValid = (pass: string) => {
    const hasLetter = /[a-zA-Z]/.test(pass);
    const hasNumber = /[0-9]/.test(pass);
    return pass.length >= 6 && hasLetter && hasNumber;
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#fcfdfe] overflow-y-auto no-scrollbar">
      {/* 背景装饰 */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[30%] bg-emerald-100/30 blur-[100px] rounded-full pointer-events-none"></div>
      <div className="fixed bottom-[-5%] right-[-5%] w-[30%] h-[30%] bg-blue-100/30 blur-[100px] rounded-full pointer-events-none"></div>

      <div className="min-h-full flex flex-col items-center justify-center p-6 py-12 relative z-10">
        <div className="w-full max-w-md">
          {/* 品牌区 */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-500 rounded-[24px] shadow-2xl shadow-emerald-200 mb-4 animate-in zoom-in duration-500">
              <span className="text-3xl">👌</span>
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tighter mb-1">干了么</h1>
            <p className="text-slate-400 font-bold text-xs">
              {mode === 'login' ? '欢迎回来，开始高效的一天' : '开启您的智能提醒生活'}
            </p>
          </div>

          {/* 表单卡片 */}
          <div className="bg-white/80 backdrop-blur-xl p-6 sm:p-8 rounded-[40px] shadow-xl border border-white shadow-slate-200/50">
            <div className="flex bg-slate-100/50 p-1.5 rounded-2xl mb-6">
              <button
                onClick={() => setMode('login')}
                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${mode === 'login' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}
              >
                登录
              </button>
              <button
                onClick={() => setMode('register')}
                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${mode === 'register' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}
              >
                注册
              </button>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              if (mode === 'login') {
                if (!loginAccount || !loginPass) return alert('请完整填写登录信息');
                // 登录不需要 loading? 为了体验一致最好也加
                onLogin(loginAccount, loginPass);
              } else {
                if (!nickname || !contact || !code || !password) return alert('请填写完整注册信息');
                const phoneRegex = /^1[3-9]\d{9}$/;
                if (!phoneRegex.test(contact)) return alert('手机号格式不正确');
                if (!isPasswordValid(password)) return alert('密码必须包含字母和数字，且长度不少于 6 位');

                // 使用 try-catch 包裹并处理 loading
                const btn = e.currentTarget.querySelector('button[type="submit"]') as HTMLButtonElement;
                if (btn) {
                  btn.disabled = true;
                  const originText = btn.innerHTML;
                  btn.innerHTML = '<span class="animate-spin">⏳</span> 处理中...';
                  try {
                    await onRegister({ nickname, contact, password });
                  } catch (err) {
                    alert('注册失败: ' + (err as Error).message);
                  } finally {
                    btn.disabled = false;
                    btn.innerHTML = originText;
                  }
                } else {
                  onRegister({ nickname, contact, password });
                }
              }
            }} className="space-y-4">
              {mode === 'login' ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">账号 (ID/手机)</label>
                    <div className="relative">
                      <Fingerprint className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input
                        type="text"
                        value={loginAccount}
                        onChange={e => setLoginAccount(e.target.value)}
                        placeholder="您的账号"
                        className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">密码</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={loginPass}
                        onChange={e => setLoginPass(e.target.value)}
                        placeholder="您的密码"
                        className="w-full pl-11 pr-11 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">昵称</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input
                        type="text"
                        value={nickname}
                        onChange={e => setNickname(e.target.value)}
                        placeholder="如何称呼您"
                        className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">手机号</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input
                        type="tel"
                        value={contact}
                        onChange={e => setContact(e.target.value.replace(/[^\d]/g, ''))}
                        placeholder="11位手机号"
                        maxLength={11}
                        className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">验证码</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={code}
                        onChange={e => setCode(e.target.value)}
                        placeholder="6位验证码"
                        className="flex-grow px-4 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                      <button
                        type="button"
                        disabled={countdown > 0}
                        onClick={handleGetCode}
                        className={`px-4 rounded-2xl text-[10px] font-black transition-all ${countdown > 0 ? 'bg-slate-100 text-slate-400' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}
                      >
                        {countdown > 0 ? `${countdown}s` : '获取验证码'}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-end px-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">设置密码</label>
                      {password && (
                        <span className={`text-[9px] font-black flex items-center gap-1 ${isPasswordValid(password) ? 'text-emerald-500' : 'text-rose-400'}`}>
                          {isPasswordValid(password) ? <CheckCircle2 className="w-2.5 h-2.5" /> : <AlertCircle className="w-2.5 h-2.5" />}
                          {isPasswordValid(password) ? '强度达标' : '含字母+数字(≥6位)'}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="字母+数字混合"
                        className="w-full pl-11 pr-11 py-3.5 bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white rounded-2xl font-bold text-sm outline-none transition-all"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                className="w-full py-4 bg-slate-900 text-white font-black rounded-[20px] shadow-xl flex items-center justify-center gap-2 active:scale-95 transition-all mt-4"
              >
                <span>{mode === 'login' ? '开启自律生活' : '完成注册'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 opacity-30">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="text-[10px] font-black uppercase tracking-tighter">银行级数据加密协议</span>
            </div>
            <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] flex items-center gap-2">
              <Sparkles className="w-3 h-3 text-emerald-400" />
              POWERED BY DOIT PRO
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthView;
