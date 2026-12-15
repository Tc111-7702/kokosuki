'use client';

// ポートフォリオ用の注記。ホームの各セクションヘッダー右端に「架空コンテンツ」である旨を赤字で表示する。
// 本番運用に戻す場合はこのコンポーネントの参照を外すだけでよい。
export function FictionalNotice({ isMobile = false }: { isMobile?: boolean }) {
  return (
    <span
      style={{
        color: '#DC2626',
        fontSize: isMobile ? 10 : 12,
        fontWeight: 600,
        lineHeight: 1.3,
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      {isMobile ? '表示されているのはすべて架空の商品です' : '※表示されているのはすべて架空の商品です'}
    </span>
  );
}
