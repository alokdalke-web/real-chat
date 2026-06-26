import React from 'react';
import { useCall } from '../context/CallContext';
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, Shield } from 'lucide-react';

const CallOverlay = () => {
  const {
    callState,
    callType,
    caller,
    callee,
    isMuted,
    isVideoOff,
    callDuration,
    acceptCall,
    endCall,
    toggleMute,
    toggleVideo,
    localVideoRef,
    remoteVideoRef,
  } = useCall();

  if (callState === 'idle') return null;

  const peer = caller || callee;
  const avatarUrl =
    peer?.profilePic || `https://avatar.iran.liara.run/username?username=${peer?.username}`;
  const isVideo = callType === 'video';

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-slate-950 text-white animate-fade-in">

      {/* VIDEO CALL — connected */}
      {isVideo && callState === 'connected' ? (
        <div className="relative flex-1 bg-black overflow-hidden">

          {/* Remote video full screen */}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />

          {/* Faint avatar shown before remote video streams */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <img
              src={avatarUrl}
              alt={peer?.username}
              className="h-24 w-24 rounded-full border-4 border-slate-700 opacity-20"
            />
          </div>

          {/* Local video — picture-in-picture */}
          <div className="absolute bottom-24 right-4 w-32 h-44 rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl bg-slate-900">
            {isVideoOff ? (
              <div className="w-full h-full flex items-center justify-center bg-slate-800">
                <VideoOff className="h-8 w-8 text-slate-500" />
              </div>
            ) : (
             <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
            )}
          </div>

          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 pt-4 pb-8 bg-gradient-to-b from-black/60 to-transparent">
            <div className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs text-slate-300 border border-white/10">
              <Shield className="h-3 w-3 text-indigo-400 animate-pulse" />
              <span>End-to-end encrypted</span>
            </div>
            <div className="rounded-full bg-black/40 px-3 py-1 text-sm font-mono font-bold text-white border border-white/10">
              {formatTime(callDuration)}
            </div>
          </div>

          {/* Bottom controls */}
          <div className="absolute bottom-0 left-0 right-0 px-4 pb-8 pt-4 flex items-center justify-center gap-5 bg-gradient-to-t from-black/70 to-transparent">
            <button
              onClick={toggleMute}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition duration-200 cursor-pointer ${
                isMuted
                  ? 'bg-rose-600 border-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>

            <button
              onClick={endCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-500 shadow-xl shadow-rose-500/40 transition duration-200 cursor-pointer"
              title="End Call"
            >
              <PhoneOff className="h-7 w-7 text-white" />
            </button>

            <button
              onClick={toggleVideo}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition duration-200 cursor-pointer ${
                isVideoOff
                  ? 'bg-rose-600 border-rose-500 text-white shadow-lg shadow-rose-500/30'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
              title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
            >
              {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
            </button>
          </div>
        </div>

      ) : (
        /* AUDIO / RINGING / CALLING layout */
        <div className="flex flex-col items-center justify-between p-8 flex-1 bg-slate-950/95 backdrop-blur-xl">

          <div className="flex items-center gap-1.5 rounded-full bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-400 border border-slate-800">
            <Shield className="h-3.5 w-3.5 text-indigo-400 animate-pulse" />
            <span>End-to-end encrypted peer connection</span>
          </div>

          <div className="flex flex-col items-center justify-center flex-1">
            <div className="relative mb-6">
              {callState !== 'connected' && (
                <>
                  <div className="absolute inset-0 animate-ping rounded-full bg-indigo-500/20 opacity-75"></div>
                  <div className="absolute -inset-4 animate-pulse rounded-full bg-indigo-500/10"></div>
                </>
              )}
              {callState === 'connected' && (
                <span className="absolute -inset-3 animate-ping rounded-full bg-indigo-500/20"></span>
              )}
              <img
                src={avatarUrl}
                alt={peer?.username}
                className="relative h-28 w-28 rounded-full border-4 border-slate-800 bg-slate-900 object-cover shadow-2xl"
              />
            </div>

            <h2 className="text-2xl font-bold tracking-wide">{peer?.username}</h2>
            <p className="mt-1 text-xs font-medium text-indigo-400/80 uppercase tracking-widest">
              {isVideo ? 'Video Call' : 'Voice Call'}
            </p>
            <p className="mt-2 text-sm font-medium text-slate-400">
              {callState === 'calling' && 'Ringing...'}
              {callState === 'ringing' && `Incoming ${isVideo ? 'Video' : 'Voice'} Call`}
              {callState === 'connected' && 'In Call'}
            </p>

            {callState === 'connected' && (
              <div className="mt-4 rounded-full bg-indigo-600/15 border border-indigo-500/20 px-4 py-1.5 text-lg font-mono font-bold tracking-wider text-indigo-400">
                {formatTime(callDuration)}
              </div>
            )}

            {callState === 'connected' && (
              <div className="mt-8 flex items-end justify-center gap-1.5 h-8">
                <span className="w-1.5 rounded-full bg-indigo-500 animate-[bounce_1s_infinite_100ms] h-4"></span>
                <span className="w-1.5 rounded-full bg-indigo-400 animate-[bounce_1s_infinite_200ms] h-7"></span>
                <span className="w-1.5 rounded-full bg-indigo-500 animate-[bounce_1s_infinite_300ms] h-5"></span>
                <span className="w-1.5 rounded-full bg-indigo-400 animate-[bounce_1s_infinite_400ms] h-8"></span>
                <span className="w-1.5 rounded-full bg-indigo-500 animate-[bounce_1s_infinite_500ms] h-3"></span>
              </div>
            )}
          </div>

          <div className="mb-8 w-full max-w-xs">
            {callState === 'ringing' ? (
              <div className="flex items-center justify-around gap-6">
                <button
                  onClick={endCall}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-500/25 transition duration-200 cursor-pointer"
                  title="Decline Call"
                >
                  <PhoneOff className="h-6 w-6 text-white" />
                </button>
                <button
                  onClick={acceptCall}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-400 shadow-lg shadow-emerald-500/35 transition duration-200 cursor-pointer"
                  title="Accept Call"
                >
                  <Phone className="h-7 w-7 text-white" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-6">
                {callState === 'connected' && (
                  <button
                    onClick={toggleMute}
                    className={`flex h-12 w-12 items-center justify-center rounded-full border transition duration-200 cursor-pointer ${
                      isMuted
                        ? 'bg-rose-500 border-rose-500 text-white shadow-lg shadow-rose-500/25'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                    title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
                  >
                    {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </button>
                )}
                <button
                  onClick={endCall}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-500/25 transition duration-200 cursor-pointer"
                  title="End Call"
                >
                  <PhoneOff className="h-6 w-6 text-white" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CallOverlay;