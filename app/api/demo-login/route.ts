import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';

// 採用担当者様向けのワンクリック・デモログイン。
// 固定のデモアカウント（採用担当者様）に対してのみサーバー側でセッションを発行する。
// 認証情報はサーバー内に閉じ、クライアントへは一切渡さない。
const DEMO_EMAIL = 'recruiter@example.com';
const DEMO_PASSWORD = 'password123';

export async function POST() {
  try {
    const signInResponse = await auth.api.signInEmail({
      body: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
      headers: await headers(),
      asResponse: true,
    });

    if (!signInResponse.ok) {
      return NextResponse.json(
        { error: 'デモアカウントへのログインに失敗しました' },
        { status: signInResponse.status },
      );
    }

    // Better Auth が発行したセッション Cookie をそのまま引き継ぐ。
    const response = NextResponse.json({ ok: true });
    for (const setCookie of signInResponse.headers.getSetCookie()) {
      response.headers.append('set-cookie', setCookie);
    }
    return response;
  } catch (e) {
    console.error('[demo-login]', e);
    return NextResponse.json(
      { error: 'デモアカウントへのログインに失敗しました' },
      { status: 500 },
    );
  }
}
