import React, { useState, useEffect, useRef } from 'react';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, Phone,
  Users, Lock, AlertCircle, Volume2, User
} from 'lucide-react';
import { getSocket } from '../../services/socket';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

export default function VoiceVideoPanel({
  roomCode,
  canJoinCall,
  currentUser
}) {
  const [inCall, setInCall] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [peers, setPeers] = useState({}); // socket_id -> { name, stream, hasVideo }
  const [callError, setCallError] = useState('');

  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef({}); // socket_id -> RTCPeerConnection
  const candidateQueuesRef = useRef({}); // socket_id -> [candidate]

  const socket = getSocket();

  // Helper to attach local stream whenever local video element mounts or stream updates
  useEffect(() => {
    if (inCall && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      localVideoRef.current.play().catch((err) => {
        console.warn('[WebRTC] local video play error:', err);
      });
    }
  }, [inCall, localStream]);

  // Clean up media streams and connections on unmount or when leaving
  const stopLocalMedia = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);

    Object.values(peerConnectionsRef.current).forEach((pc) => {
      try {
        pc.close();
      } catch (e) {
        // ignore
      }
    });
    peerConnectionsRef.current = {};
    candidateQueuesRef.current = {};
    setPeers({});
    setInCall(false);
  };

  useEffect(() => {
    return () => {
      stopLocalMedia();
    };
  }, []);

  const flushCandidateQueue = async (socketId, pc) => {
    const queue = candidateQueuesRef.current[socketId] || [];
    while (queue.length > 0) {
      const cand = queue.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (err) {
        console.warn('[WebRTC] Error adding queued candidate:', err);
      }
    }
  };

  const createPeerConnection = async (targetSocketId, peerName, isInitiator) => {
    if (peerConnectionsRef.current[targetSocketId]) {
      try {
        peerConnectionsRef.current[targetSocketId].close();
      } catch (e) {
        // ignore
      }
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current[targetSocketId] = pc;
    candidateQueuesRef.current[targetSocketId] = candidateQueuesRef.current[targetSocketId] || [];

    // Add local tracks to peer connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // ICE Candidate generation
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('webrtc_signal', {
          target_socket_id: targetSocketId,
          signal_data: { candidate: event.candidate }
        });
      }
    };

    // Remote stream received
    pc.ontrack = (event) => {
      const remoteStream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
      const hasVideo = remoteStream.getVideoTracks().length > 0;
      setPeers((prev) => ({
        ...prev,
        [targetSocketId]: {
          name: peerName,
          stream: remoteStream,
          hasVideo
        }
      }));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setPeers((prev) => {
          const copy = { ...prev };
          delete copy[targetSocketId];
          return copy;
        });
      }
    };

    // If initiator, create and send offer immediately
    if (isInitiator && socket) {
      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true
        });
        await pc.setLocalDescription(offer);
        socket.emit('webrtc_signal', {
          target_socket_id: targetSocketId,
          signal_data: offer
        });
      } catch (err) {
        console.warn('[WebRTC] Error creating offer:', err);
      }
    }

    return pc;
  };

  // WebRTC Signaling listeners
  useEffect(() => {
    if (!socket || !inCall) return;

    // Backend informs us of peers already in the call
    const handleExistingPeers = async ({ peers: existingPeers }) => {
      if (!Array.isArray(existingPeers)) return;
      for (const p of existingPeers) {
        if (p.socket_id && p.socket_id !== socket.id) {
          await createPeerConnection(p.socket_id, p.name, true);
        }
      }
    };

    // Another peer joins after us
    const handlePeerJoined = async ({ socket_id, name }) => {
      if (socket_id === socket.id) return;
      // We can let either side negotiate; if they initiate, we answer.
      // If we don't hear within a moment, or to be proactive, we prepare connection
      if (!peerConnectionsRef.current[socket_id]) {
        // Will be created on offer or answer
      }
    };

    // Forwarded WebRTC signal (offer, answer, or candidate)
    const handleSignalForward = async ({ sender_socket_id, sender_name, signal_data }) => {
      if (!signal_data || sender_socket_id === socket.id) return;

      let pc = peerConnectionsRef.current[sender_socket_id];

      try {
        if (signal_data.type === 'offer') {
          if (!pc) {
            pc = await createPeerConnection(sender_socket_id, sender_name, false);
          }
          await pc.setRemoteDescription(new RTCSessionDescription(signal_data));
          await flushCandidateQueue(sender_socket_id, pc);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          socket.emit('webrtc_signal', {
            target_socket_id: sender_socket_id,
            signal_data: answer
          });
        } else if (signal_data.type === 'answer') {
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal_data));
            await flushCandidateQueue(sender_socket_id, pc);
          }
        } else if (signal_data.candidate) {
          if (pc && pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal_data.candidate));
          } else {
            candidateQueuesRef.current[sender_socket_id] = candidateQueuesRef.current[sender_socket_id] || [];
            candidateQueuesRef.current[sender_socket_id].push(signal_data.candidate);
          }
        }
      } catch (err) {
        console.warn('[WebRTC] Signaling error handling signal:', err);
      }
    };

    const handlePeerLeft = ({ socket_id }) => {
      if (peerConnectionsRef.current[socket_id]) {
        try {
          peerConnectionsRef.current[socket_id].close();
        } catch (e) {
          // ignore
        }
        delete peerConnectionsRef.current[socket_id];
      }
      delete candidateQueuesRef.current[socket_id];
      setPeers((prev) => {
        const copy = { ...prev };
        delete copy[socket_id];
        return copy;
      });
    };

    socket.on('webrtc_existing_peers', handleExistingPeers);
    socket.on('webrtc_peer_joined', handlePeerJoined);
    socket.on('webrtc_signal_forward', handleSignalForward);
    socket.on('webrtc_peer_left', handlePeerLeft);
    socket.on('webrtc_user_left', handlePeerLeft);

    return () => {
      socket.off('webrtc_existing_peers', handleExistingPeers);
      socket.off('webrtc_peer_joined', handlePeerJoined);
      socket.off('webrtc_signal_forward', handleSignalForward);
      socket.off('webrtc_peer_left', handlePeerLeft);
      socket.off('webrtc_user_left', handlePeerLeft);
    };
  }, [inCall, socket]);

  const handleJoinCall = async () => {
    if (!canJoinCall) return;
    setCallError('');

    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        });
      } catch (mediaErr) {
        console.warn('[WebRTC] Camera unavailable or permission denied, falling back to audio only', mediaErr);
        // Fallback to audio only if webcam is not present or denied
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true
        });
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setInCall(true);
      setIsAudioMuted(false);
      setIsVideoMuted(false);

      // Notify room peers via Socket.IO
      if (socket) {
        socket.emit('webrtc_join_call', { room_code: roomCode });
      }
    } catch (err) {
      setCallError(`Could not access microphone or camera: ${err.message}. Please check browser permissions.`);
    }
  };

  const handleLeaveCall = () => {
    if (socket) {
      socket.emit('webrtc_leave_call', { room_code: roomCode });
    }
    stopLocalMedia();
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      const nextMuted = !isAudioMuted;
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
      setIsAudioMuted(nextMuted);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length === 0) {
        setCallError('No video camera detected on this device.');
        return;
      }
      const nextMuted = !isVideoMuted;
      videoTracks.forEach((track) => {
        track.enabled = !nextMuted;
      });
      setIsVideoMuted(nextMuted);
    }
  };

  const hasLocalVideoTrack = Boolean(localStream && localStream.getVideoTracks().length > 0);

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-editor-text select-none overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-editor-muted">
          <Video className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          <span>Voice & Video Call</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 font-mono border border-blue-200 dark:border-blue-800">
          WebRTC P2P
        </span>
      </div>

      {!canJoinCall ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center text-editor-muted">
          <Lock className="w-8 h-8 text-gray-400 dark:text-gray-500 mb-2" />
          <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Access Restricted</h4>
          <p className="text-xs text-gray-500 mt-1 max-w-xs">
            You do not have permission to join voice and video calls in this collaboration room.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col p-3 overflow-hidden">
          {callError && (
            <div className="mb-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{callError}</span>
            </div>
          )}

          {!inCall ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-editor-bg rounded-lg border border-editor-border">
              <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center justify-center mb-3">
                <Video className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">Start Audio / Video Call</h4>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs">
                Connect with team members in real-time using low-latency WebRTC peer-to-peer audio and video.
              </p>
              <button
                onClick={handleJoinCall}
                className="mt-5 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center space-x-2 transition"
              >
                <Phone className="w-4 h-4" />
                <span>Join Room Call</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden space-y-3">
              {/* Video Feeds Grid */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto">
                {/* Local User Stream Tile */}
                <div className="relative bg-gray-900 rounded-lg overflow-hidden border border-editor-border aspect-video flex items-center justify-center">
                  <video
                    ref={(el) => {
                      localVideoRef.current = el;
                      if (el && localStreamRef.current && el.srcObject !== localStreamRef.current) {
                        el.srcObject = localStreamRef.current;
                        el.play().catch(() => {});
                      }
                    }}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${(!hasLocalVideoTrack || isVideoMuted) ? 'hidden' : ''}`}
                  />

                  {/* Fallback avatar card when camera is off or not present */}
                  {(!hasLocalVideoTrack || isVideoMuted) && (
                    <div className="flex flex-col items-center justify-center text-gray-400 p-4 text-center">
                      <div className="w-12 h-12 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-white font-bold text-base mb-1">
                        {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                      </div>
                      <span className="text-xs font-medium text-gray-300">
                        {isVideoMuted ? 'Camera Paused' : 'Audio Only Mode'}
                      </span>
                      <span className="text-[10px] text-gray-500 mt-0.5">
                        {hasLocalVideoTrack ? 'Click camera icon to resume' : 'No webcam detected'}
                      </span>
                    </div>
                  )}

                  {/* Local User Badge */}
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/75 rounded text-[10px] text-white font-mono flex items-center space-x-1 backdrop-blur-xs">
                    <span>You ({currentUser?.name || 'Local'})</span>
                    {isAudioMuted && <MicOff className="w-3 h-3 text-red-400" />}
                  </div>
                </div>

                {/* Remote Peers Streams */}
                {Object.entries(peers).map(([peerId, peer]) => {
                  const hasRemoteVideo = peer.hasVideo && peer.stream?.getVideoTracks()?.length > 0;
                  return (
                    <div
                      key={peerId}
                      className="relative bg-gray-900 rounded-lg overflow-hidden border border-editor-border aspect-video flex items-center justify-center"
                    >
                      <video
                        autoPlay
                        playsInline
                        ref={(el) => {
                          if (el && peer.stream && el.srcObject !== peer.stream) {
                            el.srcObject = peer.stream;
                            el.play().catch(() => {});
                          }
                        }}
                        className={`w-full h-full object-cover ${!hasRemoteVideo ? 'hidden' : ''}`}
                      />

                      {!hasRemoteVideo && (
                        <div className="flex flex-col items-center justify-center text-gray-400 p-4 text-center">
                          <div className="w-12 h-12 rounded-full bg-blue-900/60 border border-blue-700 flex items-center justify-center text-white font-bold text-base mb-1">
                            {peer.name ? peer.name.charAt(0).toUpperCase() : 'P'}
                          </div>
                          <span className="text-xs font-medium text-gray-300">{peer.name || 'Remote Peer'}</span>
                          <span className="text-[10px] text-gray-500 mt-0.5 flex items-center space-x-1">
                            <Volume2 className="w-3 h-3 text-emerald-400" />
                            <span>Voice Connected</span>
                          </span>
                        </div>
                      )}

                      <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/75 rounded text-[10px] text-white font-mono backdrop-blur-xs">
                        {peer.name || 'Remote Peer'}
                      </div>
                    </div>
                  );
                })}

                {/* Waiting for peers placeholder if alone */}
                {Object.keys(peers).length === 0 && (
                  <div className="border border-dashed border-editor-border rounded-lg aspect-video flex flex-col items-center justify-center text-center p-4 bg-editor-bg/50">
                    <Users className="w-6 h-6 text-editor-muted mb-1" />
                    <span className="text-xs font-medium text-editor-muted">Waiting for collaborators...</span>
                    <span className="text-[10px] text-editor-muted mt-0.5">
                      Others in room can join this call anytime
                    </span>
                  </div>
                )}
              </div>

              {/* Call Controls Bar */}
              <div className="p-2.5 bg-editor-sidebar border border-editor-border rounded-lg flex items-center justify-center space-x-3">
                <button
                  onClick={toggleAudio}
                  title={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`p-2.5 rounded-full transition ${
                    isAudioMuted
                      ? 'bg-red-600 text-white'
                      : 'bg-editor-inactiveTab text-editor-text hover:bg-editor-border'
                  }`}
                >
                  {isAudioMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  onClick={toggleVideo}
                  disabled={!hasLocalVideoTrack}
                  title={
                    !hasLocalVideoTrack
                      ? 'No webcam detected'
                      : isVideoMuted
                      ? 'Turn on camera'
                      : 'Turn off camera'
                  }
                  className={`p-2.5 rounded-full transition ${
                    !hasLocalVideoTrack
                      ? 'bg-editor-inactiveTab text-gray-400 opacity-50 cursor-not-allowed'
                      : isVideoMuted
                      ? 'bg-red-600 text-white'
                      : 'bg-editor-inactiveTab text-editor-text hover:bg-editor-border'
                  }`}
                >
                  {isVideoMuted || !hasLocalVideoTrack ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                </button>

                <button
                  onClick={handleLeaveCall}
                  title="Leave Call"
                  className="p-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white transition shadow-xs"
                >
                  <PhoneOff className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
