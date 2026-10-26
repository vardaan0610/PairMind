import React, { useState, useEffect, useRef } from 'react';
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, Phone,
  Users, Lock, AlertCircle, Volume2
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
  const [peers, setPeers] = useState({}); // socket_id -> { name, stream }
  const [callError, setCallError] = useState('');

  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef({}); // socket_id -> RTCPeerConnection

  const socket = getSocket();

  // Clean up media streams on unmount or when leaving
  const stopLocalMedia = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    Object.values(peerConnectionsRef.current).forEach((pc) => pc.close());
    peerConnectionsRef.current = {};
    setPeers({});
    setInCall(false);
  };

  useEffect(() => {
    return () => {
      stopLocalMedia();
    };
  }, []);

  // WebRTC Signaling listeners
  useEffect(() => {
    if (!socket || !inCall) return;

    // A new peer entered the call
    const handlePeerJoined = async ({ socket_id, name }) => {
      createPeerConnection(socket_id, name, true);
    };

    // Forwarded WebRTC signal (offer, answer, or candidate)
    const handleSignalForward = async ({ sender_socket_id, sender_name, signal_data }) => {
      let pc = peerConnectionsRef.current[sender_socket_id];
      if (!pc) {
        pc = createPeerConnection(sender_socket_id, sender_name, false);
      }

      try {
        if (signal_data.type === 'offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal_data));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('webrtc_signal', {
            target_socket_id: sender_socket_id,
            signal_data: answer
          });
        } else if (signal_data.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal_data));
        } else if (signal_data.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal_data.candidate));
        }
      } catch (err) {
        console.warn('[WebRTC] Signaling error:', err);
      }
    };

    const handlePeerLeft = ({ socket_id }) => {
      if (peerConnectionsRef.current[socket_id]) {
        peerConnectionsRef.current[socket_id].close();
        delete peerConnectionsRef.current[socket_id];
      }
      setPeers((prev) => {
        const copy = { ...prev };
        delete copy[socket_id];
        return copy;
      });
    };

    socket.on('webrtc_peer_joined', handlePeerJoined);
    socket.on('webrtc_signal_forward', handleSignalForward);
    socket.on('webrtc_peer_left', handlePeerLeft);
    socket.on('webrtc_user_left', handlePeerLeft);

    return () => {
      socket.off('webrtc_peer_joined', handlePeerJoined);
      socket.off('webrtc_signal_forward', handleSignalForward);
      socket.off('webrtc_peer_left', handlePeerLeft);
      socket.off('webrtc_user_left', handlePeerLeft);
    };
  }, [inCall, socket]);

  const createPeerConnection = (targetSocketId, peerName, isInitiator) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionsRef.current[targetSocketId] = pc;

    // Add local tracks to peer connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // ICE Candidate generation
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('webrtc_signal', {
          target_socket_id: targetSocketId,
          signal_data: { candidate: event.candidate }
        });
      }
    };

    // Remote stream received
    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      setPeers((prev) => ({
        ...prev,
        [targetSocketId]: {
          name: peerName,
          stream: remoteStream
        }
      }));
    };

    // If initiator, create offer
    if (isInitiator) {
      pc.onnegotiationneeded = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc_signal', {
            target_socket_id: targetSocketId,
            signal_data: offer
          });
        } catch (err) {
          console.warn('[WebRTC] Negotiation error:', err);
        }
      };
    }

    return pc;
  };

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
        // Fallback to audio only if webcam is not present or denied
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true
        });
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      setInCall(true);
      setIsAudioMuted(false);
      setIsVideoMuted(false);

      // Notify room peers via Socket.IO
      socket.emit('webrtc_join_call', { room_code: roomCode });
    } catch (err) {
      setCallError(`Could not access media devices: ${err.message}. Please check browser permissions.`);
    }
  };

  const handleLeaveCall = () => {
    socket.emit('webrtc_leave_call', { room_code: roomCode });
    stopLocalMedia();
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsAudioMuted(!isAudioMuted);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsVideoMuted(!isVideoMuted);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-gray-200 select-none overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
          <Video className="w-4 h-4 text-rose-400" />
          <span>Voice & Video Conferencing</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-950/60 text-rose-300 font-mono border border-rose-800">
          WebRTC P2P
        </span>
      </div>

      {!canJoinCall ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center text-gray-400">
          <Lock className="w-8 h-8 text-gray-500 mb-2" />
          <h4 className="text-sm font-semibold text-gray-300">Access Restricted</h4>
          <p className="text-xs text-gray-500 mt-1 max-w-xs">
            You do not have permission to join voice and video calls in this collaboration room.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col p-3 overflow-hidden">
          {callError && (
            <div className="mb-3 p-2 rounded bg-red-950/40 border border-red-800 text-xs text-red-300 flex items-start space-x-1.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{callError}</span>
            </div>
          )}

          {!inCall ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-editor-bg rounded-lg border border-editor-border">
              <div className="w-12 h-12 rounded-full bg-indigo-900/40 text-indigo-400 border border-indigo-700/60 flex items-center justify-center mb-3">
                <Video className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-gray-200">Start Audio / Video Call</h4>
              <p className="text-xs text-gray-400 mt-1 max-w-xs">
                Connect with team members in real-time using peer-to-peer WebRTC audio and video.
              </p>
              <button
                onClick={handleJoinCall}
                className="mt-5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs flex items-center space-x-2 transition"
              >
                <Phone className="w-4 h-4" />
                <span>Join Room Call</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden space-y-3">
              {/* Video Feeds Grid */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto">
                {/* Local User Stream */}
                <div className="relative bg-editor-bg rounded-lg overflow-hidden border border-editor-border aspect-video flex items-center justify-center">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${isVideoMuted ? 'hidden' : ''}`}
                  />
                  {isVideoMuted && (
                    <div className="text-center text-gray-500">
                      <VideoOff className="w-8 h-8 mx-auto mb-1" />
                      <span className="text-xs">Camera Off</span>
                    </div>
                  )}
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/60 rounded text-[10px] text-white font-mono flex items-center space-x-1">
                    <span>You ({currentUser?.name || 'Local'})</span>
                    {isAudioMuted && <MicOff className="w-3 h-3 text-red-400" />}
                  </div>
                </div>

                {/* Remote Peers Streams */}
                {Object.entries(peers).map(([peerId, peer]) => (
                  <div
                    key={peerId}
                    className="relative bg-editor-bg rounded-lg overflow-hidden border border-editor-border aspect-video flex items-center justify-center"
                  >
                    <video
                      autoPlay
                      playsInline
                      ref={(el) => {
                        if (el && peer.stream) el.srcObject = peer.stream;
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/60 rounded text-[10px] text-white font-mono">
                      {peer.name || 'Remote Peer'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Call Controls Bar */}
              <div className="p-2.5 bg-editor-sidebar border border-editor-border rounded-lg flex items-center justify-center space-x-3">
                <button
                  onClick={toggleAudio}
                  title={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
                  className={`p-2.5 rounded-full transition ${
                    isAudioMuted ? 'bg-red-600 text-white' : 'bg-editor-inactiveTab text-gray-200 hover:bg-editor-border'
                  }`}
                >
                  {isAudioMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  onClick={toggleVideo}
                  title={isVideoMuted ? 'Turn on camera' : 'Turn off camera'}
                  className={`p-2.5 rounded-full transition ${
                    isVideoMuted ? 'bg-red-600 text-white' : 'bg-editor-inactiveTab text-gray-200 hover:bg-editor-border'
                  }`}
                >
                  {isVideoMuted ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                </button>

                <button
                  onClick={handleLeaveCall}
                  title="Leave Call"
                  className="p-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white transition"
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
