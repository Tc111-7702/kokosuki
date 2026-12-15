'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { useAuthBackIconColor } from '@/hooks/useAuthPrimaryButtonStyle';
import { KokosukiLogo } from '@/components/ui/KokosukiLogo';
import loginServiceIntro from '@/components/ui/assets/login-service-intro.png';
import { LoginSplash } from '@/components/LoginSplash';
import { loginDisplayFont } from '@/lib/layout';
import { markLoginSplashSeen, shouldShowLoginSplash } from '@/lib/loginSplash';
import { getThemeSnapshot, subscribeTheme } from '@/lib/appThemeStore';
import { clearSignupPendingSession } from '@/lib/signupPendingCancel';
import { clearSignupFavorites } from '@/lib/signupFavorites';

// ログインのトップ（イントロ＋スプラッシュ）。
// 堅牢性のため、ここに来たら signup/login フローの残骸をすべて掃除する：
// - sessionStorage のお気に入り（クライアント）
// - signupPending / LoginFlowPending の Cookie（HttpOnly のため middleware(proxy.ts) が破棄）
// スプラッシュは初回入場時のみ表示（他ページから戻った/ログアウト直後は出さない）。
export default function LoginPage() {
  const router = useRouter();

  useEffect(() => {
    const clearPending = () => {
      void clearSignupPendingSession();
      clearSignupFavorites();
    };
    clearPending();

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clearPending();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  // スプラッシュ判定は sessionStorage 依存でクライアントのみ。ハイドレーション不一致を避けるため
  // マウント後に確定させる（setState 同期呼び出しを避けるためタイマー経由）。
  const [showSplash, setShowSplash] = useState<boolean | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(shouldShowLoginSplash()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const isDark = useSyncExternalStore(
    subscribeTheme,
    () => getThemeSnapshot() === 'dark',
    () => false,
  );
  const backIconColor = useAuthBackIconColor();

  if (showSplash === null) {
    return <div className="min-h-screen bg-white" aria-busy="true" />;
  }
  if (showSplash) {
    return (
      <LoginSplash
        onFinish={() => {
          markLoginSplashSeen();
          setShowSplash(false);
        }}
      />
    );
  }

  const titleColor = isDark ? '#ffffff' : '#111111';
  const taglineColor = isDark ? '#ffffff' : '#555555';
  const dividerTextColor = isDark ? '#ffffff' : '#111111';
  const dividerLineColor = isDark ? '#ffffff' : '#111111';

  return (
    <div className={`login-intro ${loginDisplayFont.className} flex flex-col items-center min-h-[100dvh] bg-white px-6 py-10 max-md:pt-10 max-md:pb-16`}>
      <div className="relative w-full max-w-[360px] flex flex-col items-center flex-1 justify-center max-md:flex-none max-md:justify-start max-md:translate-y-4">
        <button
          type="button"
          onClick={() => router.push('/welcome')}
          className="absolute top-0 left-0 -ml-1 p-1 active:opacity-60 max-md:-top-10 max-md:-left-2"
          aria-label="戻る"
        >
          <ChevronLeft size={28} strokeWidth={2} color={backIconColor} />
        </button>
        <img
          src={loginServiceIntro.src}
          alt=""
          width={loginServiceIntro.width}
          height={loginServiceIntro.height}
          className="block w-full max-w-[270px] h-auto md:hidden"
        />
        <div className="hidden md:block md:-translate-y-8 shrink-0">
          <KokosukiLogo width={280} />
        </div>

        <div className="login-intro-content w-full flex flex-col items-center">
          <div className="login-intro-text w-full flex flex-col items-center md:-translate-y-10">
            <p className="login-intro-tagline mt-6 md:mt-3 w-full text-center" style={{ color: taglineColor }}>
              あなたの好きが見つかる・広がる
            </p>

            <h1 className="login-intro-title mt-3 w-full text-center" style={{ color: titleColor }}>
              <span className="login-intro-brand">ココスキ</span>
              {' '}へようこそ！
            </h1>
          </div>

          <div className="login-intro-actions w-full max-md:-mx-2 max-md:w-[calc(100%+1rem)] max-md:translate-y-0 md:-mx-8 md:w-[calc(100%+4rem)] md:-translate-y-10">
            <button
              type="button"
              onClick={() => router.push('/signup')}
              className="login-intro-primary-btn mt-10 max-md:mt-6 md:mt-6 w-full h-[52px] max-md:h-auto max-md:min-h-[50px] max-md:py-3.5 rounded-2xl max-md:rounded-lg text-[16px] font-bold active:opacity-80"
            >
              はじめての方
            </button>

            <div className="login-intro-divider mt-6 max-md:mt-3 md:mt-3 w-full flex items-center gap-3">
              <span className="login-intro-divider-line flex-1" style={{ backgroundColor: dividerLineColor }} aria-hidden="true" />
              <span className="login-intro-divider-text shrink-0" style={{ color: dividerTextColor }}>登録済みの方はこちら</span>
              <span className="login-intro-divider-line flex-1" style={{ backgroundColor: dividerLineColor }} aria-hidden="true" />
            </div>

            <button
              type="button"
              onClick={() => router.push('/login/signin')}
              className="login-intro-secondary-btn mt-4 max-md:mt-3 md:mt-3 w-full h-[52px] max-md:h-auto max-md:min-h-[50px] max-md:py-3.5 rounded-2xl max-md:rounded-lg text-[16px] font-bold active:opacity-80"
            >
              ログイン
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
