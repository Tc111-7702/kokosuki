'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KokosukiLogo } from '@/components/ui/KokosukiLogo';
import { loginDisplayFont } from '@/lib/layout';

// 入口の選択ページ（ログインの前）。
// - 一般ユーザー: 通常のログイン/新規登録フロー（/login）へ。
// - 採用担当者様: サーバー側でデモアカウントのセッションを発行し、そのまま /home へ。
//   認証情報は /api/demo-login（サーバー）内に閉じており、画面には出さない。
export default function WelcomePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRecruiter = async () => {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/demo-login', { method: 'POST' });
      if (!res.ok) throw new Error('demo-login failed');
      // Cookie 発行済み。フルナビゲーションでアプリへ。
      window.location.href = '/home';
    } catch {
      setError('デモログインに失敗しました。時間をおいて再度お試しください。');
      setLoading(false);
    }
  };

  return (
    <div className={`${loginDisplayFont.className} flex flex-col items-center min-h-[100dvh] bg-white px-5 py-10 md:px-6`}>
      <div className="w-full max-w-[380px] md:max-w-[400px] flex flex-col items-center flex-1 justify-center">
        <KokosukiLogo width={240} />

        <h1 className="mt-6 text-center text-[20px] font-black" style={{ color: '#111' }}>
          ご利用方法をお選びください
        </h1>

        <div className="mt-10 w-full flex flex-col gap-4">
          {/* 一般ユーザー */}
          <button
            type="button"
            onClick={() => router.push('/login')}
            disabled={loading}
            className="w-full rounded-2xl px-5 py-3 text-center active:opacity-80 transition-opacity disabled:opacity-50"
            style={{ background: '#F2B800', color: '#1A1A1A' }}
          >
            <span className="block text-[16px] font-black">一般ユーザーの方はこちら</span>
            <span className="block text-[12px] font-bold mt-1" style={{ color: '#7A5F00' }}>
              ログイン / 新規登録へ進みます
            </span>
          </button>

          {/* 採用担当者様（ワンクリック・デモログイン） */}
          <button
            type="button"
            onClick={handleRecruiter}
            disabled={loading}
            className="w-full rounded-2xl px-5 py-3 text-center active:opacity-80 transition-opacity disabled:opacity-60"
            style={{ background: '#1A1A1A', color: '#FFFFFF' }}
          >
            <span className="block text-[16px] font-black">
              {loading ? 'ログインしています…' : '採用担当者様はこちら'}
            </span>
            <span className="block text-[12px] font-bold mt-1" style={{ color: '#CFCFCF' }}>
              ワンクリックでデモアカウントにログインして体験できます
            </span>
          </button>

          {error && (
            <p className="text-center text-[13px] font-bold" style={{ color: '#DC2626' }}>
              {error}
            </p>
          )}
        </div>

        <p className="mt-8 max-w-[280px] text-left text-[11px] leading-relaxed" style={{ color: '#AAA' }}>
          ※ 本サービスはポートフォリオ用のデモです。表示されている商品・店舗はすべて架空のものです
        </p>
      </div>
    </div>
  );
}
