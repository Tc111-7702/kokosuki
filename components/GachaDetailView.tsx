'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Heart, ChevronRight, Bell } from 'lucide-react';
import { useIsMobile } from '@/hooks/useIsMobile';
import type { GachaDetail, NearbySpot } from '@/components/gacha-types';
import { NearbyButton } from '@/components/NearbyButton';
import { LineupSection } from '@/components/LineupSection';
import { WeeklyVoices } from '@/components/WeeklyVoices';
import { GachaRelatedLists } from '@/components/GachaRelatedLists';
import { StatCard } from '@/components/ui/StatCard';
import { PostCard } from '@/components/PostCard';
import { StockPostCard, type StockFeedPost } from '@/components/StockPostCard';
import { InlineReplies } from '@/components/InlineReplies';
import type { FeedPost } from '@/components/community-types';
import { getThemeSnapshot, subscribeTheme } from '@/lib/appThemeStore';
import { setGachaLiked } from '@/hooks/useLikedGachas';
import { MAP_DEFAULT_CENTER } from '@/map/geo';

const STATUS_LABEL: Record<string, string> = {
  on_sale: '発売中', coming_soon: '発売予定', ended: '終了',
};
// ─── 投稿セクション ────────────────────────────────────────────────────────

type OpenReply = { id: string; type: 'post' | 'stock' } | null;

function GachaPostsSection({ gachaId, seriesName, isMobile, onClose }: { gachaId: string; seriesName: string; isMobile: boolean; onClose: () => void }) {
  const router = useRouter();
  const isDark = useSyncExternalStore(
    subscribeTheme,
    () => getThemeSnapshot() === 'dark',
    () => false,
  );
  // 「みんなで見る」→ home のコミュニティタブを、このガチャで検索した状態で開く
  // （seriesName は gacha と1:1なので、系列名で検索したのと同義）。
  const communityUrl = `/home?tab=community&gachaId=${gachaId}&label=${encodeURIComponent(seriesName)}`;
  // オーバーレイを閉じてからホームへ遷移する（オーバーレイが残らないように）。
  const goCommunity = () => { onClose(); router.push(communityUrl); };
  const [posts,         setPosts]         = useState<(FeedPost | StockFeedPost)[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);
  const [openReply,     setOpenReply]     = useState<OpenReply>(null);

  useEffect(() => {
    fetch('/api/me')
      .then(r => r.json())
      .then((d: { user: { id: string } | null }) => { if (d.user?.id) setCurrentUserId(d.user.id); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`/api/posts/feed?type=search&gachaIds=${gachaId}&includeEnded=1`)
      .then(r => r.json())
      .then(d => {
        // feed API はバケツ分離（{stock, feed}）で返すのでここで結合する
        const all: (FeedPost | StockFeedPost)[] = [...(d.stock ?? []), ...(d.feed ?? [])];
        all.sort((a, b) =>
          (a.postType === 'stock' ? 0 : 1) - (b.postType === 'stock' ? 0 : 1) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setPosts(all);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [gachaId]);

  const toggleReply = (id: string, type: 'post' | 'stock') =>
    setOpenReply(prev => (prev?.id === id ? null : { id, type }));

  const handleDelete = (id: string) =>
    setPosts(prev => prev.filter(p => p.id !== id));

  const updateReplyCount = (id: string, delta: number) =>
    setPosts(prev => prev.map(p =>
      p.id === id ? { ...p, _count: { ...p._count, replies: p._count.replies + delta } } : p
    ));

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '16px 0', color: '#CCC', fontSize: 13 }}>読み込み中…</div>
  );
  if (posts.length === 0) return (
    <div style={{ textAlign: 'center', padding: '16px 0', color: '#CCC', fontSize: 13 }}>まだ投稿がありません</div>
  );

  // ── モバイル: 在庫優先の縦並び ─────────────────────────────────────────
  if (isMobile) {
    // 1回の取得で在庫≤15＋通常≤5（計≤20）を表示。「みんなで見る」は投稿数に関わらず常時表示でホームへ。
    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 12 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: isDark ? '#FFFFFF' : '#1A1A1A' }}>このシリーズのみんなの投稿</p>
          <button onClick={goCommunity}
            style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'none', border: 'none',
              cursor: 'pointer', fontSize: 12, color: '#999', fontWeight: 600, flexShrink: 0, whiteSpace: 'nowrap' }}>
            みんなで見る <ChevronRight size={14} color="#999" />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {posts.map(p => {
            const type = p.postType as 'post' | 'stock';
            const isOpen = openReply?.id === p.id;
            return (
              <div key={p.id} style={{ marginBottom: isOpen ? 0 : 4 }}>
                {type === 'post'
                  ? <PostCard
                      post={p as FeedPost}
                      interactive={false}
                      currentUserId={currentUserId}
                      onDelete={handleDelete}
                      onReplyClick={() => toggleReply(p.id, type)}
                      replyOpen={isOpen}
                      flushX
                      compactY
                    />
                  : <StockPostCard
                      post={p as StockFeedPost}
                      interactive={false}
                      currentUserId={currentUserId}
                      onDelete={handleDelete}
                      onReplyClick={() => toggleReply(p.id, type)}
                      replyOpen={isOpen}
                      flushX
                      compactY
                    />
                }
                {isOpen && (
                  <InlineReplies
                    postId={p.id}
                    postType={type}
                    currentUserId={currentUserId}
                    postOwner={p.user}
                    onCountChange={(delta) => updateReplyCount(p.id, delta)}
                    flushX
                    compactY
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── デスクトップ: 左=在庫、右=通常、別々スクロール ──────────────────────
  const stockPosts  = posts.filter(p => p.postType === 'stock') as StockFeedPost[];
  const normalPosts = posts.filter(p => p.postType === 'post')  as FeedPost[];
  const COL_H = 520;

  const colHeader = (title: string, count: number) => (
    <div style={{ marginBottom: 10, padding: '0 2px' }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 800, color: isDark ? '#FFFFFF' : '#1A1A1A' }}>
        {title}{' '}
        <span style={{ fontSize: 11, color: '#999', fontWeight: 600 }}>({count})</span>
      </p>
    </div>
  );
  const colShellStyle = (lightBg: string): React.CSSProperties => ({
    flex: 1,
    minWidth: 0,
    background: isDark ? '#0a0a0a' : lightBg,
    border: isDark ? '1px solid #262626' : 'none',
    borderRadius: 16,
    padding: '14px 12px',
  });

  return (
    <div>
      {/* 投稿(在庫+通常の合計) ＋「みんなで見る」（投稿数に関わらず常時表示、押すとホームへ） */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 12, padding: '0 2px' }}>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: isDark ? '#FFFFFF' : '#1A1A1A' }}>
          このシリーズのみんなの投稿{' '}
          <span style={{ fontSize: 12, color: '#999', fontWeight: 600 }}>({posts.length})</span>
        </p>
        <button onClick={goCommunity}
          style={{ display: 'flex', alignItems: 'center', gap: 2, background: 'none', border: 'none',
            cursor: 'pointer', fontSize: 12, color: '#999', fontWeight: 600 }}>
          みんなで見る <ChevronRight size={14} color="#999" />
        </button>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
      {/* 左列: 在庫情報 */}
      <div style={colShellStyle('#F3F4F6')}>
        {colHeader('在庫情報', stockPosts.length)}
        <div style={{ maxHeight: COL_H, overflowY: 'scroll', display: 'flex', flexDirection: 'column', paddingRight: 4 }}>
          {stockPosts.length === 0
            ? <p style={{ fontSize: 12, color: '#CCC', textAlign: 'center', marginTop: 24 }}>まだ在庫情報がありません</p>
            : stockPosts.map(p => {
                const isOpen = openReply?.id === p.id;
                return (
                  <div key={p.id} style={{ marginBottom: isOpen ? 0 : 8 }}>
                    <StockPostCard
                      post={p}
                      interactive={false}
                      currentUserId={currentUserId}
                      onDelete={handleDelete}
                      onReplyClick={() => toggleReply(p.id, 'stock')}
                      replyOpen={isOpen}
                    />
                    {isOpen && (
                      <InlineReplies
                        postId={p.id}
                        postType="stock"
                        currentUserId={currentUserId}
                        onCountChange={(delta) => updateReplyCount(p.id, delta)}
                      />
                    )}
                  </div>
                );
              })
          }
        </div>
      </div>
      {/* 右列: 引いた！ */}
      <div style={colShellStyle('#FFF7ED')}>
        {colHeader('引いた！', normalPosts.length)}
        <div style={{ maxHeight: COL_H, overflowY: 'scroll', display: 'flex', flexDirection: 'column', paddingRight: 4 }}>
          {normalPosts.length === 0
            ? <p style={{ fontSize: 12, color: '#CCC', textAlign: 'center', marginTop: 24 }}>まだ投稿がありません</p>
            : normalPosts.map(p => {
                const isOpen = openReply?.id === p.id;
                return (
                  <div key={p.id} style={{ marginBottom: isOpen ? 0 : 8 }}>
                    <PostCard
                      post={p as FeedPost}
                      interactive={false}
                      currentUserId={currentUserId}
                      onDelete={handleDelete}
                      onReplyClick={() => toggleReply(p.id, 'post')}
                      replyOpen={isOpen}
                    />
                    {isOpen && (
                      <InlineReplies
                        postId={p.id}
                        postType="post"
                        currentUserId={currentUserId}
                        onCountChange={(delta) => updateReplyCount(p.id, delta)}
                      />
                    )}
                  </div>
                );
              })
          }
        </div>
      </div>
      </div>
    </div>
  );
}

// ─── ガチャ詳細ビュー（オーバーレイ / 直リンクページ 共通） ───────────────────
// gachaId を prop で受け取り、閉じる動作は onClose に委譲する。

export function GachaDetailView({ gachaId, onClose }: { gachaId: string; onClose: () => void }) {
  const id = gachaId;
  const router   = useRouter();
  const [gacha,         setGacha]         = useState<GachaDetail | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [imgRatio,      setImgRatio]      = useState(1);
  const [liked,         setLiked]         = useState(false);
  const [likeCount,     setLikeCount]     = useState(0);
  // 今週発売(coming_soon)用: 今週発売枠か・楽しみの声を投稿したユーザー数
  // 発売通知の購読状態は gachaLike(いいね) と同義なので別管理しない（liked をそのまま使う）。
  const [inWeekly,      setInWeekly]      = useState(false);
  const [voiceUserCount, setVoiceUserCount] = useState(0);
  const [likePending,   setLikePending]   = useState(false);
  const [nearbyOpen,    setNearbyOpen]    = useState(false);
  const [nearbySpots,   setNearbySpots]   = useState<NearbySpot[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError,   setNearbyError]   = useState<string | null>(null);
  const MOBILE_BREAKPOINT = 768;
  const isMobile = useIsMobile(MOBILE_BREAKPOINT);
  const isDark = useSyncExternalStore(
    subscribeTheme,
    () => getThemeSnapshot() === 'dark',
    () => false,
  );

  // id が変わったら状態をリセット（オーバーレイで別ガチャを開いたとき用）。
  useEffect(() => {
    setGacha(null);
    setLoading(true);
    setNearbyOpen(false);
    setNearbySpots([]);
    setNearbyError(null);
    fetch('/api/gacha/' + id)
      .then((r) => r.json())
      .then((d) => setGacha(d.gacha))
      .finally(() => setLoading(false));
    fetch('/api/gacha/' + id + '/like')
      .then((r) => r.json())
      .then((d) => { setLiked(!!d.liked); setLikeCount(d.count ?? 0); })
      .catch(() => {});
    // 今週発売枠か・楽しみの声のユーザー数（枠外なら inWeekly=false）
    setInWeekly(false);
    setVoiceUserCount(0);
    fetch('/api/gacha/' + id + '/weekly')
      .then((r) => r.json())
      .then((d) => { setInWeekly(!!d.inWeekly); setVoiceUserCount(d.voiceUserCount ?? 0); })
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    if (isMobile) return;
    doFetchNearby();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, id]);

  const fetchNearbyAt = async (lat: number, lng: number) => {
    try {
      const r = await fetch(
        '/api/spots/nearby?lat=' + lat +
        '&lng=' + lng +
        '&gachaId=' + encodeURIComponent(id) +
        '&limit=7'
      );
      const d = await r.json();
      setNearbySpots(d.spots ?? []);
    } catch {
      setNearbyError('取得に失敗しました');
    } finally {
      setNearbyLoading(false);
    }
  };

  const doFetchNearby = () => {
    if (nearbySpots.length > 0) return;
    setNearbyLoading(true);
    setNearbyError(null);
    if (!navigator.geolocation) {
      void fetchNearbyAt(MAP_DEFAULT_CENTER.lat, MAP_DEFAULT_CENTER.lng);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { void fetchNearbyAt(coords.latitude, coords.longitude); },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          void fetchNearbyAt(MAP_DEFAULT_CENTER.lat, MAP_DEFAULT_CENTER.lng);
          return;
        }
        setNearbyError('位置情報を取得できませんでした');
        setNearbyLoading(false);
      },
    );
  };

  const handleNearby = () => {
    if (nearbyOpen) { setNearbyOpen(false); return; }
    setNearbyOpen(true);
    doFetchNearby();
  };

  // いいねトグル。発売予定の「発売をお知らせ」ボタンも右上ハートもこれを呼ぶ（通知＝いいねに一本化）。
  const handleLike = async () => {
    if (likePending) return;
    setLikePending(true);
    try {
      const res = await fetch('/api/gacha/' + id + '/like', { method: 'POST' });
      if (!res.ok) return;
      const d = await res.json();
      setLiked(!!d.liked);
      setLikeCount(d.count ?? likeCount);
      // 全カード共通の likedSet も同期する（見つける/ホーム検索のカードのハートも即追従）。
      setGachaLiked(id, !!d.liked);
    } finally {
      setLikePending(false);
    }
  };

  // 店舗詳細（マップ）へ。オーバーレイを閉じてから遷移する。
  const handleSpotClick = (spotId: string) => {
    onClose();
    router.push('/map?spotId=' + spotId + '&highlightGachaId=' + id);
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100%', background: '#FFFFFF' }}>
      <p style={{ color: '#C8780A', fontWeight: 700, fontSize: 14 }}>読み込み中...</p>
    </div>
  );

  if (!gacha) return (
    <div style={{ height: '100%', background: '#FFFFFF', overflowY: 'auto' }}>
      <div style={{
        display: 'flex', alignItems: 'center',
        padding: '16px 20px', position: 'sticky', top: 0, zIndex: 10,
        background: isDark ? '#0a0a0a' : 'rgba(255,254,239,0.92)',
        backdropFilter: isDark ? 'none' : 'blur(8px)',
        borderBottom: isDark ? '1px solid #262626' : 'none',
      }}>
        <button type="button" onClick={onClose} aria-label="戻る" style={{
          width: 36, height: 36, borderRadius: 18, border: 'none',
          background: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.07)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <ArrowLeft size={18} color={isDark ? '#d4d4d4' : '#555'} aria-hidden="true" />
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60%' }}>
        <p style={{ color: '#999', fontSize: 14 }}>ガチャが見つかりません</p>
      </div>
    </div>
  );

  const cardW       = 540;
  const imgH        = Math.round(cardW * imgRatio);
  const statusColor = gacha.status === 'on_sale' ? '#22C55E'
    : gacha.status === 'coming_soon' ? '#F59E0B' : '#9CA3AF';
  // 発売予定(coming_soon)は専用UI。近くにある/統計/ラインナップ/投稿一覧は出さない（発売後の情報のため）。
  const isComingSoon = gacha.status === 'coming_soon';

  const tags = (
    <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', flexWrap: isMobile ? 'nowrap' : 'wrap', gap: isMobile ? 6 : 10, minWidth: 0 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
          background: statusColor, color: '#fff' }}>
          {STATUS_LABEL[gacha.status] ?? gacha.status}
        </span>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
          background: '#E5E7EB', color: '#1A1A1A',
        }}>
          ガチャ
        </span>
        {gacha.isReissue && <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: '#FEF3C7', color: '#D97706' }}>再販</span>}
      </div>
      <span style={{ color: '#DC2626', fontSize: isMobile ? 11 : 12, fontWeight: 600, lineHeight: 1.3, minWidth: 0 }}>
        {isMobile ? '表示されている商品、店舗はすべて架空のものです' : '※表示されている商品、店舗はすべて架空のものです'}
      </span>
    </div>
  );

  const titleBlock = (size: number) => (
    <div>
      <p style={{ fontSize: 12, color: '#999', fontWeight: 600, margin: '0 0 4px' }}>{gacha.ipName}</p>
      <h1 style={{ fontSize: size, fontWeight: 900, color: isDark ? '#FFFFFF' : '#1A1A1A', margin: 0, lineHeight: 1.3 }}>
        {gacha.seriesName}
      </h1>
    </div>
  );

  const statsBlock = (cols: number) => (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: cols === 3 ? 10 : 12 }}>
      <StatCard label="1回の価格"    value={'¥' + gacha.price}          accent="#F2B800" />
      <StatCard label="みんなの投稿" value={String(gacha.postCount)}    />
      <StatCard label="今週引いた"   value={String(gacha.weeklyPulls)}  />
    </div>
  );

  // 今週発売の統計（価格＋楽しみ＝声を投稿したユーザー数）。発売時期は出さない。既存 StatCard と同じ見た目。
  const statsBlockComingSoon = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
      <StatCard label="1回の価格" value={'¥' + gacha.price}        accent="#F2B800" />
      <StatCard label="楽しみ"    value={String(voiceUserCount)}  />
    </div>
  );

  // 発売をお知らせ（＝いいねトグルと同義）。ON(liked)=「通知オン」、OFF=「発売をお知らせ」。
  // 押下で /like を叩き、右上ハートとも連動する。
  const notifyButton = (
    <button
      type="button"
      onClick={handleLike}
      disabled={likePending}
      aria-pressed={liked}
      style={{
        width: '100%', padding: '16px 0', borderRadius: 16,
        border: liked ? '2px solid #F2B800' : 'none',
        background: liked ? (isDark ? 'rgba(242,184,0,0.12)' : '#FFF8D0') : '#F2B800',
        color: liked ? (isDark ? '#F2B800' : '#B45309') : '#3A2B00',
        fontWeight: 800, fontSize: 15, cursor: likePending ? 'default' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        opacity: likePending ? 0.6 : 1,
      }}
    >
      <Bell size={18} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
      {liked ? '通知オン' : '発売をお知らせ'}
    </button>
  );

  return (
    <div style={{ height: '100%', background: '#FFFFFF', overflowY: 'auto' }}>

      {/* topbar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 20px', position: 'sticky', top: 0, zIndex: 10,
        background: isDark ? '#0a0a0a' : 'rgba(255,254,239,0.92)',
        backdropFilter: isDark ? 'none' : 'blur(8px)',
        borderBottom: isDark ? '1px solid #262626' : 'none',
      }}>
        <button type="button" onClick={onClose} aria-label="戻る" style={{
          width: 36, height: 36, borderRadius: 18, border: 'none',
          background: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.07)',
          cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <ArrowLeft size={18} color={isDark ? '#d4d4d4' : '#555'} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleLike}
          aria-pressed={liked}
          aria-label={likeCount > 0 ? `お気に入り ${likeCount}件` : 'お気に入り'}
          style={{
          height: 36, borderRadius: 18, border: 'none', padding: '0 12px',
          background: liked ? 'rgba(255,77,77,0.12)' : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0,0,0,0.07)'),
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5,
        }}>
          <Heart size={18} fill={liked ? '#FF4D4D' : 'none'} color={liked ? '#FF4D4D' : (isDark ? '#d4d4d4' : '#555')} aria-hidden="true" />
          {likeCount > 0 && (
            <span style={{ fontSize: 13, fontWeight: 700, color: liked ? '#FF4D4D' : (isDark ? '#d4d4d4' : '#555') }}>
              {likeCount}
            </span>
          )}
        </button>
      </div>

      {isMobile ? (
        /* ── モバイルレイアウト ── */
        <div style={{ padding: '0 16px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            background: 'linear-gradient(135deg, ' + gacha.gradientFrom + ', ' + gacha.gradientTo + ')' }}>
            {gacha.imageUrl
              ? <img src={gacha.imageUrl} alt={gacha.seriesName}
                  onLoad={(e) => { const img = e.currentTarget; if (img.naturalWidth > 0) setImgRatio(img.naturalHeight / img.naturalWidth); }}
                  style={{ width: '100%', objectFit: 'cover', display: 'block' }} />
              : <div style={{ height: 320 }} />
            }
          </div>
          {tags}
          {titleBlock(20)}
          {isComingSoon ? (
            <>
              {inWeekly && notifyButton}
              {statsBlockComingSoon}
              <LineupSection gacha={gacha} />
              {/* ラインナップと楽しみの声の入力欄のあいだを少し開ける */}
              {inWeekly && (
                <div style={{ marginTop: 8 }}>
                  <WeeklyVoices gachaId={id} isDark={isDark} onCountChange={setVoiceUserCount} />
                </div>
              )}
            </>
          ) : (
            <>
              <NearbyButton gacha={gacha} nearbyOpen={nearbyOpen} nearbyLoading={nearbyLoading}
                nearbyError={nearbyError} nearbySpots={nearbySpots}
                onToggle={handleNearby} onSpotClick={handleSpotClick} isMobile={true} />
              {statsBlock(3)}
              <LineupSection gacha={gacha} />
              <GachaPostsSection gachaId={id} seriesName={gacha.seriesName} isMobile={true} onClose={onClose} />
            </>
          )}
        </div>
      ) : (
        /* ── デスクトップレイアウト ── */
        <div style={{ padding: '0 24px 40px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', gap: 28, alignItems: 'flex-start' }}>
            {/* 左カラム: 画像＋（発売予定なら）その下に楽しみの声（入力欄＋一覧・個別スクロール） */}
            <div style={{ width: cardW, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ borderRadius: 20, overflow: 'hidden',
                boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
                background: 'linear-gradient(135deg, ' + gacha.gradientFrom + ', ' + gacha.gradientTo + ')',
                minHeight: 320 }}>
                {gacha.imageUrl
                  ? <img src={gacha.imageUrl} alt={gacha.seriesName}
                      onLoad={(e) => { const img = e.currentTarget; if (img.naturalWidth > 0) setImgRatio(img.naturalHeight / img.naturalWidth); }}
                      style={{ width: '100%', height: imgH || 'auto', objectFit: 'cover', display: 'block' }} />
                  : <div style={{ height: 480 }} />
                }
              </div>
              {isComingSoon && inWeekly && (
                <WeeklyVoices gachaId={id} isDark={isDark} onCountChange={setVoiceUserCount} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 240, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {tags}
              {titleBlock(24)}
              {isComingSoon ? (
                /* 発売予定: 近くにある？があった位置に 発売をお知らせ＋統計＋ラインナップ＋関連リスト を縦に配置 */
                <>
                  {inWeekly && notifyButton}
                  {statsBlockComingSoon}
                  <LineupSection gacha={gacha} />
                  <GachaRelatedLists gachaId={id} isDark={isDark} />
                </>
              ) : (
                <NearbyButton gacha={gacha} alwaysOpen nearbyOpen={nearbyOpen} nearbyLoading={nearbyLoading}
                  nearbyError={nearbyError} nearbySpots={nearbySpots}
                  onToggle={handleNearby} onSpotClick={handleSpotClick} isMobile={false} />
              )}
            </div>
          </div>
          {!isComingSoon && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {statsBlock(3)}
              <LineupSection gacha={gacha} />
              <GachaPostsSection gachaId={id} seriesName={gacha.seriesName} isMobile={false} onClose={onClose} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
