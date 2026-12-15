'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { GachaCard, type GachaItem as Gacha } from '@/components/ui/GachaCard';
import { useIsMobile } from '@/hooks/useIsMobile';
import { FictionalNotice } from '@/components/FictionalNotice';

interface Props {
  title: string;
  subtitle: string;
  color: string;
  colorDark: string;
  colorMid: string;
  apiUrl: string;
  scrollId: string;    // CSSクラス名に使う一意ID 例: "trending" | "coming-soon"
  showRank?: boolean;
  badgeLabel?: string; // 指定時は各カードのバッジを固定ラベルに（例: 今秋発売）
}

const MOBILE_BREAKPOINT = 768;
const NARROW_BREAKPOINT = 341; // 340px以下でカードを縮小して3枚目を覗かせる

export function HorizontalGachaSection({ title, color, apiUrl, scrollId, showRank = true, badgeLabel }: Props) {
  const [gachas, setGachas] = useState<Gacha[]>([]);
  const [loading, setLoading] = useState(true);
  const isMobile = useIsMobile(MOBILE_BREAKPOINT);
  const isNarrow = useIsMobile(NARROW_BREAKPOINT);
  const [scrollRatio, setScrollRatio] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollClass = `h-gacha-scroll-${scrollId}`;

  useEffect(() => {
    fetch(apiUrl)
      .then(r => r.json())
      .then(d => { setGachas(d.gachas ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [apiUrl]);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrollRatio(max > 0 ? el.scrollLeft / max : 0);
  }, []);

  // paddingLeft = inset + ヘッダー余白(4/8) で 1位の数字左端が「あ」(20/24px) と縦に揃う
  const rankNumberInset = showRank ? (isMobile ? (isNarrow ? 48 : 64) : 112) : undefined;
  // gap >= inset + 余白 で左隣カードと数字が重ならない
  const cardGap = rankNumberInset != null
    ? rankNumberInset + (isMobile ? (isNarrow ? 8 : 16) : 28)
    : (isMobile ? 12 : 32);
  const cardW = isMobile ? (isNarrow ? 118 : 150) : 270;

  const slide = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'right' ? (cardW + cardGap) * 2 : -(cardW + cardGap) * 2, behavior: 'smooth' });
  };

  if (loading) return (
    <div style={{ padding: '16px 20px', color: '#BBB', fontSize: 13, fontWeight: 700 }}>読み込み中…</div>
  );
  if (gachas.length === 0) return null;

  const cls = scrollClass;
  const rankScrollPaddingLeft = rankNumberInset != null ? rankNumberInset + (isMobile ? 4 : 8) : 0;

  return (
    <div style={{ marginLeft: isMobile ? 0 : 16, marginRight: isMobile ? 0 : 16 }}>
      {/* ヘッダー（簡素な黒文字タイトル）。モバイルは外側marginを外したので paddingLeft に 16 を足してタイトル位置を維持 */}
      <div style={{ paddingTop: isMobile ? 12 : 16, paddingBottom: isMobile ? 6 : 8, paddingLeft: isMobile ? 20 : 8, paddingRight: isMobile ? 16 : 8, display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'baseline', gap: isMobile ? 2 : 8 }}>
        <p style={{ fontSize: isMobile ? 15 : 18, fontWeight: 700, color: '#111', margin: 0, letterSpacing: '-0.01em', flexShrink: 0 }}>{title}</p>
        <FictionalNotice isMobile={isMobile} />
      </div>

      {/* 横スクロールグリッド（スクロールバーは常に非表示・スワイプ/矢印で操作） */}
      <style>{`
        .${cls}::-webkit-scrollbar { display: none; }
      `}</style>
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className={cls}
        style={{
          display: 'flex',
          // ランキング数字が左にはみ出す分、showRank 時は gap と左余白を広げる
          gap: cardGap,
          overflowX: 'auto',
          overflowY: 'hidden', // 上下方向のスクロールを出さない
          paddingBottom: 10,
          // モバイルは外側marginを外したぶん paddingLeft に 16 を足す。
          // paddingLeft は中身と一緒にスクロールするため、1枚目は従来位置のまま、
          // スクロール時はカードが画面端まで見切れる（マップの店舗カードと同じ挙動）。
          paddingLeft: rankScrollPaddingLeft + (isMobile ? 16 : 0),
          // モバイルは末尾カードの右にも左と同じ 16px の余白をつける
          paddingRight: isMobile ? 16 : 0,
          scrollbarWidth: 'none',
        }}
      >
        {gachas.map((item, rank) => (
          <GachaCard key={item.id} gacha={item} rank={rank} showRank={showRank} rankNumberInset={rankNumberInset} isMobile={isMobile} narrow={isNarrow} badgeLabel={badgeLabel} variant="favorite" />
        ))}
      </div>

      {/* 矢印＋プログレスバー（デスクトップのみ） */}
      {!isMobile && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 20 }}>
          <button onClick={() => slide('left')} style={{
            flexShrink: 0, width: 36, height: 36, borderRadius: '50%', border: '1.5px solid #DDD',
            background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, color: '#555', transition: 'border-color 150ms',
          }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = '#999')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = '#DDD')}
          >‹</button>

          <div style={{ flex: 1, maxWidth: 560, height: 6, background: '#E5E5E5', borderRadius: 3, position: 'relative' }}>
            <div style={{
              position: 'absolute', top: 0, height: '100%', borderRadius: 3,
              background: color, width: '30%',
              left: `${scrollRatio * 70}%`,
              transition: 'left 100ms',
            }} />
          </div>

          <button onClick={() => slide('right')} style={{
            flexShrink: 0, width: 36, height: 36, borderRadius: '50%', border: '1.5px solid #DDD',
            background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, color: '#555', transition: 'border-color 150ms',
          }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = '#999')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = '#DDD')}
          >›</button>
        </div>
      )}
    </div>
  );
}
