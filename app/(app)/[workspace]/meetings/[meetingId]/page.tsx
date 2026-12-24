'use client';

import '@livekit/components-styles';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  LiveKitRoom, 
  RoomAudioRenderer, 
  useTracks, 
  useLocalParticipant, 
  VideoTrack,
  useChat
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import { 
  ArrowLeft, Loader2, Video, VideoOff, Settings, 
  Link2, PhoneOff, Mic, MicOff, ScreenShare, Pin, PinOff,
  MessageSquare, X
} from 'lucide-react';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { notifyWhatsAppUpdate } from '@/lib/client/notify-whatsapp';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Meeting } from '@/types';
import { useT } from '@/lib/i18n/useT';

type State = 'loading' | 'ready' | 'not_configured' | 'error' | 'not_found';

export default function MeetingRoomPage() {
  const params = useParams<{ workspace: string; meetingId: string }>();
  const router = useRouter();
  const { currentUser, currentWorkspace } = useWorkspaceStore();
  const db = createClient();
  const t = useT('meetings');

  const [state, setState] = useState<State>('loading');
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [token, setToken] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [ending, setEnding] = useState(false);
  const joinedRef = useRef(false);

  const backHref = `/${params.workspace}/meetings`;

  useEffect(() => {
    let cancelled = false;
    async function init() {
      // 1. Load the meeting.
      const { data: m } = await db.from('meetings').select('*').eq('id', params.meetingId).single();
      if (cancelled) return;
      if (!m) { setState('not_found'); return; }
      setMeeting(m as Meeting);

      // 2. Get a LiveKit token (server verifies auth + membership).
      try {
        const res = await fetch('/api/meetings/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room: (m as Meeting).room_name }),
        });
        if (cancelled) return;
        if (res.status === 503) { setState('not_configured'); return; }
        if (!res.ok) { setState('error'); return; }
        const data = await res.json();
        setToken(data.token);
        setServerUrl(data.url);
        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    }
    init();
    return () => { cancelled = true; };
  }, [params.meetingId]);

  // Live-sync the meeting row (e.g. host ends the meeting, or it goes live).
  useRealtimeRefresh(
    [{ table: 'meetings', filter: `id=eq.${params.meetingId}` }],
    async () => {
      const { data } = await db.from('meetings').select('*').eq('id', params.meetingId).maybeSingle();
      if (data) setMeeting(data as Meeting);
    },
    !!params.meetingId,
  );

  // Presence: mark joined + set meeting live.
  const handleConnected = async () => {
    if (joinedRef.current || !meeting || !currentUser) return;
    joinedRef.current = true;
    const now = new Date().toISOString();
    await db.from('meeting_participants').upsert(
      { meeting_id: meeting.id, user_id: currentUser.id, joined_at: now, left_at: null },
      { onConflict: 'meeting_id,user_id' },
    );
    await db.from('meetings').update({ status: 'live', started_at: meeting.started_at || now }).eq('id', meeting.id);
  };

  const handleLeave = async () => {
    if (meeting && currentUser) {
      await db.from('meeting_participants').update({ left_at: new Date().toISOString() }).eq('meeting_id', meeting.id).eq('user_id', currentUser.id);
    }
    router.push(backHref);
  };

  const handleEnd = async () => {
    if (!meeting) return;
    setEnding(true);
    try {
      const res = await fetch('/api/meetings/end', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId: meeting.id }),
      });
      if (!res.ok) throw new Error();
      toast.success(t('meetingRoomEndedToast'));
      if (meeting && currentWorkspace) {
        notifyWhatsAppUpdate({ workspaceId: currentWorkspace.id, event: 'meeting.ended', meetingId: meeting.id });
      }
    } catch {
      toast.error(t('meetingRoomEndErrorToast'));
    }
    router.push(backHref);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t('meetingsLinkCopiedToast'));
    } catch {
      toast.error(t('meetingsCopyLinkErrorToast'));
    }
  };

  const isHost = !!(meeting && currentUser && meeting.created_by === currentUser.id);

  // ── Non-room states ───────────────────────────────────────────────────────
  if (state === 'loading') {
    return (
      <RoomShell title={meeting?.title} backHref={backHref}>
        <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm">{t('meetingRoomPreparingText')}</p>
        </div>
      </RoomShell>
    );
  }

  if (state === 'not_found') {
    return (
      <RoomShell title={t('meetingRoomNotFoundTitle')} backHref={backHref}>
        <CenterCard icon={<VideoOff className="h-7 w-7" />} title={t('meetingRoomNotFoundTitle')} desc={t('meetingRoomNotFoundDesc')}>
          <Link href={backHref}><Button variant="outline" size="sm">{t('meetingRoomBackToListButton')}</Button></Link>
        </CenterCard>
      </RoomShell>
    );
  }

  if (state === 'not_configured') {
    return (
      <RoomShell title={meeting?.title} backHref={backHref}>
        <CenterCard icon={<Settings className="h-7 w-7" />} title={t('meetingRoomNotConfiguredTitle')}
          desc={t('meetingRoomNotConfiguredDesc')}>
          <Link href={backHref}><Button variant="outline" size="sm">{t('meetingRoomBackButton')}</Button></Link>
        </CenterCard>
      </RoomShell>
    );
  }

  if (state === 'error') {
    return (
      <RoomShell title={meeting?.title} backHref={backHref}>
        <CenterCard icon={<VideoOff className="h-7 w-7" />} title={t('meetingRoomErrorTitle')} desc={t('meetingRoomErrorDesc')}>
          <Button variant="outline" size="sm" onClick={() => location.reload()}>{t('meetingRoomRetryButton')}</Button>
        </CenterCard>
      </RoomShell>
    );
  }

  // ── Live room ─────────────────────────────────────────────────────────────
  return (
    <RoomShell title={meeting?.title} backHref={backHref} onLeave={handleLeave} onCopy={copyLink} onEnd={isHost ? handleEnd : undefined} ending={ending}>
      <div
        className="h-full w-full overflow-hidden"
        style={{ '--lk-accent-bg': '#106CD8', '--lk-accent-fg': '#ffffff' } as React.CSSProperties}
        data-lk-theme="default"
      >
        <LiveKitRoom
          token={token}
          serverUrl={serverUrl}
          connect
          video={true}
          audio={true}
          onConnected={handleConnected}
          onDisconnected={handleLeave}
          style={{ height: '100%' }}
        >
          <CustomVideoConference />
          <RoomAudioRenderer />
        </LiveKitRoom>
      </div>
    </RoomShell>
  );
}

function CustomVideoConference() {
  const t = useT('meetings');
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );

  const { 
    isMicrophoneEnabled, 
    isCameraEnabled, 
    isScreenShareEnabled, 
    localParticipant 
  } = useLocalParticipant();

  const [pinnedTrackKey, setPinnedTrackKey] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false);

  // Auto-pin screen share if available
  const screenShareTrack = tracks.find((t) => t.source === Track.Source.ScreenShare);
  const activePinnedTrack = tracks.find((t) => `${t.participant.sid}_${t.source}` === pinnedTrackKey) || screenShareTrack;

  // Filter out the pinned track from the grid/list
  const otherTracks = activePinnedTrack
    ? tracks.filter((t) => `${t.participant.sid}_${t.source}` !== `${activePinnedTrack.participant.sid}_${activePinnedTrack.source}`)
    : tracks;

  const toggleMic = async () => {
    if (!localParticipant) return;
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (err) {
      console.error('Failed to toggle mic:', err);
      toast.error(t('meetingRoomMicErrorToast'));
    }
  };

  const toggleCam = async () => {
    if (!localParticipant) return;
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (err) {
      console.error('Failed to toggle camera:', err);
      toast.error(t('meetingRoomCameraErrorToast'));
    }
  };

  const toggleScreen = async () => {
    if (!localParticipant) return;
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch (err) {
      console.error('Failed to toggle screen share:', err);
      toast.error(t('meetingRoomScreenShareErrorToast'));
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-neutral-950 p-3 justify-between overflow-hidden">
      {/* Video Area & Chat Panel */}
      <div className="flex-1 min-h-0 flex flex-row gap-0 md:gap-3 overflow-hidden relative">
        {/* Video Grid / Split View */}
        <div className="flex-1 min-w-0 flex flex-col md:flex-row gap-3 overflow-hidden">
          {activePinnedTrack ? (
            // Split Layout (Pinned / Screen Share active)
            <>
              {/* Pinned Video (Large) */}
              <div className="flex-1 min-w-0 h-full relative">
                <VideoTile
                  track={activePinnedTrack}
                  isPinned={true}
                  onPinToggle={() => setPinnedTrackKey(null)}
                />
              </div>

              {/* Sidebar / Bottom strip for other participants */}
              <div className="w-full md:w-64 shrink-0 flex md:flex-col gap-3 overflow-x-auto md:overflow-x-visible md:overflow-y-auto max-h-[120px] md:max-h-none pb-2 md:pb-0">
                {otherTracks.map((t) => (
                  <div key={`${t.participant.sid}_${t.source}`} className="w-40 h-24 md:w-full md:h-36 shrink-0">
                    <VideoTile
                      track={t}
                      isPinned={false}
                      onPinToggle={() => setPinnedTrackKey(`${t.participant.sid}_${t.source}`)}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            // Grid Layout (No one pinned)
            <div className={cn(
              "grid w-full h-full gap-3",
              tracks.length === 1 ? "grid-cols-1 grid-rows-1" :
              tracks.length === 2 ? "grid-cols-1 md:grid-cols-2 grid-rows-2 md:grid-rows-1" :
              tracks.length <= 4 ? "grid-cols-2 grid-rows-2" :
              tracks.length <= 6 ? "grid-cols-2 md:grid-cols-3 grid-rows-3 md:grid-rows-2" :
              "grid-cols-3 grid-rows-3"
            )}>
              {tracks.map((t) => (
                <VideoTile
                  key={`${t.participant.sid}_${t.source}`}
                  track={t}
                  isPinned={false}
                  onPinToggle={() => setPinnedTrackKey(`${t.participant.sid}_${t.source}`)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Responsive Chat Sidebar */}
        {showChat && (
          <div className="absolute md:relative inset-y-0 right-0 z-20 w-full md:w-80 h-full border-l border-neutral-850 bg-neutral-900 flex flex-col shrink-0 overflow-hidden rounded-2xl md:ml-3 shadow-2xl md:shadow-none">
            <div className="p-3.5 border-b border-neutral-850 flex justify-between items-center bg-neutral-900 shrink-0">
              <span className="text-xs font-bold text-white">{t('meetingRoomChatHeader')}</span>
              <button 
                onClick={() => setShowChat(false)} 
                className="text-neutral-400 hover:text-white p-1.5 rounded-lg hover:bg-neutral-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <CustomChat />
            </div>
          </div>
        )}
      </div>

      {/* Premium Custom Control Bar */}
      <div className="mt-3 flex justify-center items-center gap-3 bg-neutral-900/80 border border-neutral-800/40 backdrop-blur-md px-5 py-3 rounded-2xl mx-auto max-w-fit shadow-xl z-10">
        <button
          onClick={toggleMic}
          aria-label={!isMicrophoneEnabled ? t('meetingRoomMicOnAria') : t('meetingRoomMicOffAria')}
          className={cn(
            "p-3 rounded-xl transition-all duration-200 active:scale-95",
            !isMicrophoneEnabled ? "bg-rose-500 text-white" : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
          )}
        >
          {!isMicrophoneEnabled ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <button
          onClick={toggleCam}
          aria-label={!isCameraEnabled ? t('meetingRoomCameraOnAria') : t('meetingRoomCameraOffAria')}
          className={cn(
            "p-3 rounded-xl transition-all duration-200 active:scale-95",
            !isCameraEnabled ? "bg-rose-500 text-white" : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
          )}
        >
          {!isCameraEnabled ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
        </button>

        <button
          onClick={toggleScreen}
          aria-label={isScreenShareEnabled ? t('meetingRoomScreenShareStopAria') : t('meetingRoomScreenShareStartAria')}
          className={cn(
            "p-3 rounded-xl transition-all duration-200 active:scale-95",
            isScreenShareEnabled ? "bg-emerald-500 text-white animate-pulse" : "bg-neutral-800 hover:bg-neutral-700 text-neutral-200"
          )}
        >
          <ScreenShare className="h-5 w-5" />
        </button>

        {/* Chat Toggle Button */}
        <button
          onClick={() => setShowChat(!showChat)}
          aria-label={t('meetingRoomChatToggleAria')}
          className={cn(
            "p-3 rounded-xl transition-all duration-200 active:scale-95",
            showChat ? "bg-primary text-white" : "bg-neutral-800 hover:bg-neutral-750 text-neutral-200"
          )}
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

function CustomChat() {
  const t = useT('meetings');
  const { send, chatMessages } = useChat();
  const [messageText, setMessageText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageText.trim() && send) {
      try {
        await send(messageText.trim());
        setMessageText('');
      } catch (err) {
        console.error('Failed to send message:', err);
        toast.error(t('meetingRoomChatSendErrorToast'));
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-neutral-950/40 text-white">
      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 min-h-0">
        {chatMessages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-neutral-500">
            {t('meetingRoomChatEmptyText')}
          </div>
        ) : (
          chatMessages.map((msg) => {
            const senderName = msg.from?.name || msg.from?.identity || t('meetingRoomChatDefaultSender');
            const isSelf = msg.from?.isLocal;
            return (
              <div key={msg.id || msg.timestamp} className={cn("flex flex-col", isSelf ? "items-end" : "items-start")}>
                <span className="text-[10px] text-neutral-400 mb-0.5 px-1 font-medium">
                  {senderName}
                </span>
                <div className={cn(
                  "max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed break-words shadow-sm",
                  isSelf 
                    ? "bg-primary text-white rounded-tr-none" 
                    : "bg-neutral-800 text-neutral-100 rounded-tl-none"
                )}>
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input Form */}
      <form onSubmit={onSubmit} className="p-3 border-t border-neutral-850 bg-neutral-900 flex gap-2 shrink-0">
        <input
          type="text"
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          placeholder={t('meetingRoomChatInputPlaceholder')}
          className="flex-1 min-w-0 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 outline-none focus:border-primary transition-colors"
        />
        <button
          type="submit"
          disabled={!messageText.trim()}
          className="bg-primary hover:bg-primary/90 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 shrink-0"
        >
          {t('meetingRoomChatSendButton')}
        </button>
      </form>
    </div>
  );
}

function VideoTile({ track, isPinned, onPinToggle }: { track: any; isPinned: boolean; onPinToggle: () => void }) {
  const t = useT('meetings');
  const isVideoEnabled = track.participant.isCameraEnabled || track.source === Track.Source.ScreenShare;
  const isAudioMuted = !track.participant.isMicrophoneEnabled;
  const initials = track.participant.identity.slice(0, 2).toUpperCase();

  return (
    <div className="relative w-full h-full bg-neutral-900 rounded-2xl overflow-hidden border border-neutral-850/60 group shadow-lg flex items-center justify-center">
      {isVideoEnabled ? (
        <VideoTrack trackRef={track} className="w-full h-full object-cover animate-fade-in" />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 text-white gap-3">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 border border-primary/20 shadow-inner">
            <span className="text-sm font-bold tracking-wider text-primary">{initials}</span>
            {track.participant.isSpeaking && (
              <span className="absolute -inset-1 rounded-full border border-primary animate-ping opacity-60" />
            )}
          </div>
          <span className="text-[11px] font-semibold text-neutral-400">{track.participant.name || track.participant.identity}</span>
        </div>
      )}

      {/* Participant Name & Status Overlay */}
      <div className="absolute bottom-3 left-3 bg-neutral-950/60 border border-neutral-800/40 backdrop-blur-sm px-2.5 py-1 rounded-xl flex items-center gap-2 max-w-[calc(100%-2rem)]">
        <span className="text-[10px] font-bold text-white truncate">
          {track.participant.name || track.participant.identity}
          {track.source === Track.Source.ScreenShare && t('meetingRoomPresentingSuffix')}
        </span>
        {isAudioMuted && (
          <MicOff className="h-3 w-3 text-rose-500 shrink-0" />
        )}
      </div>

      {/* Hover Pin Button */}
      <button
        onClick={onPinToggle}
        aria-label={isPinned ? t('meetingRoomUnpinAria') : t('meetingRoomPinAria')}
        className={cn(
          "absolute top-3 right-3 p-2 rounded-xl border backdrop-blur-sm transition-all duration-200 active:scale-95",
          isPinned
            ? "bg-primary border-primary/40 text-white"
            : "bg-neutral-950/60 border-neutral-850/40 text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-white hover:bg-neutral-900"
        )}
      >
        {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function RoomShell({ title, backHref, onLeave, onCopy, onEnd, ending, children }: { title?: string; backHref: string; onLeave?: () => void; onCopy?: () => void; onEnd?: () => void; ending?: boolean; children: React.ReactNode }) {
  const t = useT('meetings');
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-neutral-950">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={backHref} className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary"><Video className="h-3.5 w-3.5" /></span>
            <span className="truncate text-sm font-bold text-foreground">{title || t('meetingRoomDefaultTitle')}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {onCopy && (
            <Button size="sm" variant="outline" onClick={onCopy} className="gap-1.5">
              <Link2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{t('meetingRoomCopyLinkButton')}</span>
            </Button>
          )}
          {onLeave && (
            <Button size="sm" variant={onEnd ? 'outline' : 'destructive'} onClick={onLeave} disabled={ending} className="gap-1.5">{t('meetingRoomLeaveButton')}</Button>
          )}
          {onEnd && (
            <Button size="sm" variant="destructive" onClick={onEnd} disabled={ending} className="gap-1.5">
              {ending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PhoneOff className="h-3.5 w-3.5" />} <span className="hidden sm:inline">{t('meetingRoomEndButton')}</span>
            </Button>
          )}
        </div>
      </div>
      <div className="relative flex-1 bg-neutral-950 overflow-hidden">{children}</div>
    </div>
  );
}

function CenterCard({ icon, title, desc, children }: { icon: React.ReactNode; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">{icon}</div>
      <p className="mt-4 text-base font-bold text-foreground">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{desc}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}
