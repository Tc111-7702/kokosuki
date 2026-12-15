import { NextRequest, NextResponse } from 'next/server';
import { hasKokosukiSession, kokosukiApiUnauthorized } from '@/lib/kokosukiApiAuth';
import { isPublicKokosukiApiPath } from '@/lib/kokosukiApiPublicPaths';
import { LOGIN_FLOW_COOKIE_NAME } from '@/lib/loginFlowCookie';
import { SIGNUP_PENDING_COOKIE_NAME } from '@/lib/signupPendingCookie';

// (app) 配下のルート（ログイン必須）
const APP_PREFIX = ['/home', '/mypage', '/map', '/feed', '/gacha', '/settings', '/post', '/notifications'];
// 未ログインでも開く公開ページ（ログイン／新規登録の同意リンク）
const PUBLIC_APP_PATHS = ['/settings/terms', '/settings/privacy'];
// (auth) 配下のルート（ログイン済みならアプリへ）
const AUTH_PATHS = ['/welcome', '/login', '/signup'];

function handleApiAuth(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;

  if (isPublicKokosukiApiPath(pathname, request.method)) {
    return null;
  }

  if (hasKokosukiSession(request)) {
    return null;
  }

  return kokosukiApiUnauthorized();
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = hasKokosukiSession(request);

  if (pathname.startsWith('/api/')) {
    const apiResult = handleApiAuth(request);
    if (apiResult) return apiResult;
    return NextResponse.next();
  }

  // 旧形式の再設定リンク → Better Auth エンドポイントへ
  if (pathname.startsWith('/reset-password/')) {
    const url = request.nextUrl.clone();
    url.pathname = `/api/auth${pathname}`;
    return NextResponse.redirect(url);
  }

  // ① ルート `/` → セッションの有無で振り分け
  //    未ログインは入口の選択ページ（一般ユーザー / 採用担当者様）へ。
  if (pathname === '/') {
    return NextResponse.redirect(
      new URL(hasSession ? '/home' : '/welcome', request.url),
    );
  }

  // ② アプリルート → 未ログインなら /login へ（ブラウザ遷移前に from を残す）
  const isPublicAppPath = PUBLIC_APP_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (!isPublicAppPath && APP_PREFIX.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    if (!hasSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname); // ログイン後に元のページへ戻れるよう
      return NextResponse.redirect(loginUrl);
    }
  }

  // ③ 認証ルート → ログイン済みなら /home へ
  if (AUTH_PATHS.some((p) => pathname.startsWith(p))) {
    if (hasSession) {
      return NextResponse.redirect(new URL('/home', request.url));
    }
  }

  // ③' ログイントップ `/login` に来たら、signup / login フローの Cookie を全部破棄して
  //     クリーンな入口にする（sessionStorage はページ側で破棄）。HttpOnly のため middleware で行う。
  if (pathname === '/login') {
    const res = NextResponse.next();
    res.cookies.set(SIGNUP_PENDING_COOKIE_NAME, '', { path: '/', maxAge: 0 });
    res.cookies.set(LOGIN_FLOW_COOKIE_NAME, '', { path: '/', maxAge: 0 });
    return res;
  }

  // ④ メール入力ページに入った時点で、前回の送信で残ったログインフローチケットを破棄する。
  //    「認証コード/パスワードページへの遷移可否」は送信/確認の成功時に再発行されるため、
  //    メール入力に戻る・直打ちで来た時点の古いチケットは無効化しておく（戻る操作の後始末）。
  if (pathname === '/login/email') {
    const res = NextResponse.next();
    res.cookies.set(LOGIN_FLOW_COOKIE_NAME, '', { path: '/', maxAge: 0 });
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/welcome',
    '/home/:path*',
    '/mypage/:path*',
    '/map/:path*',
    '/feed/:path*',
    '/gacha/:path*',
    '/settings/:path*',
    '/post/:path*',
    '/notifications/:path*',
    '/login/:path*',
    '/signup/:path*',
    '/resetPassword/:path*',
    '/reset-password/:path*',
    '/api/profile/reset-password',
    '/api/auth/:path*',
    '/api/:path*',
  ],
};
