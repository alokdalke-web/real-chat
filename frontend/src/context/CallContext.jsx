import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';

const CallContext = createContext();

export const useCall = () => useContext(CallContext);

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export const CallProvider = ({ children }) => {
  const [callState, setCallState] = useState('idle');
  const [callType, setCallType] = useState('audio');
  const [caller, setCaller] = useState(null);
  const [callee, setCallee] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);

  const { socket } = useSocket();
  const { authUser } = useAuth();

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const incomingOfferRef = useRef(null);
  const incomingCallTypeRef = useRef('audio');
  const timerIntervalRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const localAudioRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const activePeerId = caller?._id || callee?._id;

  const resetCallState = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setCallDuration(0);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((track) => track.stop());
      remoteStreamRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    pendingCandidatesRef.current = [];
    incomingOfferRef.current = null;
    incomingCallTypeRef.current = 'audio';
    setCallState('idle');
    setCallType('audio');
    setCaller(null);
    setCallee(null);
    setIsMuted(false);
    setIsVideoOff(false);
  };

  // ✅ THE FIX: re-attach streams once video elements are in the DOM
  useEffect(() => {
    if (callState === 'connected' && callType === 'video') {
      // Small timeout lets CallOverlay finish rendering the <video> elements
      const timer = setTimeout(() => {
        if (localStreamRef.current && localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
        if (remoteStreamRef.current && remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStreamRef.current;
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [callState, callType]);

  // Also re-attach whenever the video refs themselves become available
  const setLocalVideoRef = (el) => {
    localVideoRef.current = el;
    if (el && localStreamRef.current) {
      el.srcObject = localStreamRef.current;
    }
  };

  const setRemoteVideoRef = (el) => {
    remoteVideoRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
    }
  };

  const createPeerConnection = (targetUserId) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('iceCandidate', { to: targetUserId, candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        remoteStreamRef.current = event.streams[0];
        // Attach immediately if ref already exists, otherwise the useEffect above handles it
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0];
        }
      }
    };

 pc.onconnectionstatechange = () => {
  if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
    // Peer dropped — emit log if we were connected
    if (pcRef.current && callState === 'connected' && socket && activePeerId) {
      socket.emit('callLog', {
        to: activePeerId,
        callType,
        duration: callDuration,
        initiatedBy: callee ? authUser._id : caller?._id,
      });
    }
    resetCallState();
  }
};

    return pc;
  };

  const processPendingCandidates = async () => {
    if (pcRef.current && pcRef.current.remoteDescription) {
      while (pendingCandidatesRef.current.length > 0) {
        const candidate = pendingCandidatesRef.current.shift();
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.error('Failed to add pending candidate:', e);
        }
      }
    }
  };

  useEffect(() => {
    if (!socket) return;

    socket.on('incomingCall', ({ signal, fromUser, callType: incomingType }) => {
      if (callState !== 'idle') {
        socket.emit('endCall', { to: fromUser._id });
        return;
      }
      setCallState('ringing');
      setCallType(incomingType || 'audio');
      setCaller(fromUser);
      incomingOfferRef.current = signal;
      incomingCallTypeRef.current = incomingType || 'audio';
    });

    socket.on('callAccepted', async ({ signal }) => {
      if (callState === 'calling' && pcRef.current) {
        try {
          await pcRef.current.setRemoteDescription(new RTCSessionDescription(signal));
          setCallState('connected');
          await processPendingCandidates();
        } catch (error) {
          console.error('Error accepting remote description:', error);
          resetCallState();
        }
      }
    });

    socket.on('iceCandidate', async ({ candidate }) => {
      if (pcRef.current && pcRef.current.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
          console.error('Error adding ICE candidate:', error);
        }
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    });

    socket.on('callEnded', () => resetCallState());

    return () => {
      socket.off('incomingCall');
      socket.off('callAccepted');
      socket.off('iceCandidate');
      socket.off('callEnded');
    };
  }, [socket, callState]);

  useEffect(() => {
    if (callState === 'connected') {
      timerIntervalRef.current = setInterval(() => setCallDuration((p) => p + 1), 1000);
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    }
    return () => { if (timerIntervalRef.current) clearInterval(timerIntervalRef.current); };
  }, [callState]);

  const startCall = async (targetUser, type = 'audio') => {
    if (!socket || !authUser) return;
    setCallState('calling');
    setCallType(type);
    setCallee(targetUser);

    try {
      const constraints = type === 'video'
        ? { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 } } }
        : { audio: true };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      if (localAudioRef.current) localAudioRef.current.srcObject = stream;

      const pc = createPeerConnection(targetUser._id);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('callUser', {
        userToCall: targetUser._id,
        signalData: offer,
        callType: type,
        fromUser: {
          _id: authUser._id,
          username: authUser.username,
          profilePic: authUser.profilePic,
          email: authUser.email,
        },
      });
    } catch (error) {
      console.error('[WebRTC] startCall failed:', error);
      alert(`Could not start ${type} call: ${error.message}`);
      resetCallState();
    }
  };

  const acceptCall = async () => {
    if (!socket || !caller || !incomingOfferRef.current) return;
    const type = incomingCallTypeRef.current;

    try {
      const constraints = type === 'video'
        ? { audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 } } }
        : { audio: true };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      if (localAudioRef.current) localAudioRef.current.srcObject = stream;

      const pc = createPeerConnection(caller._id);
      await pc.setRemoteDescription(new RTCSessionDescription(incomingOfferRef.current));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('answerCall', { to: caller._id, signalData: answer });
      setCallState('connected');
      setCallType(type);
      await processPendingCandidates();
    } catch (error) {
      console.error('[WebRTC] acceptCall failed:', error);
      alert(`Could not accept call: ${error.message}`);
      resetCallState();
    }
  };
const endCall = () => {
  if (socket && activePeerId) {
    socket.emit('endCall', { to: activePeerId });

    // ✅ If the call was actually connected, emit a log to both users
    if (callState === 'connected') {
      const logData = {
        to: activePeerId,
        callType,
        duration: callDuration,
        initiatedBy: callee ? authUser._id : caller?._id, // callee means WE called them
      };
      socket.emit('callLog', logData);
    }
  }
  resetCallState();
};

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  return (
    <CallContext.Provider
      value={{
        callState,
        callType,
        caller,
        callee,
        isMuted,
        isVideoOff,
        callDuration,
        startCall,
        acceptCall,
        endCall,
        toggleMute,
        toggleVideo,
        localAudioRef,
        remoteAudioRef,
        // ✅ Pass callback refs so streams attach the moment elements mount
        localVideoRef: setLocalVideoRef,
        remoteVideoRef: setRemoteVideoRef,
        localStreamRef,
        remoteStreamRef,
      }}
    >
      {children}
      <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: 'none' }} />
      <audio ref={localAudioRef} autoPlay muted style={{ display: 'none' }} />
    </CallContext.Provider>
  );
};