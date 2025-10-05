import React, { useState, useEffect, useRef } from 'react';
import SimplePeer from 'simple-peer';

const WebRTCVideo = ({ socket, roomId, username }) => {
  const [peers, setPeers] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const localVideoRef = useRef(null);
  const peersRef = useRef({});
  const socketRef = useRef(socket);

  useEffect(() => {
    socketRef.current = socket;
    
    // Get user media with better error handling
    navigator.mediaDevices.getUserMedia({ 
      video: { 
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 }
      }, 
      audio: { 
        echoCancellation: true,
        noiseSuppression: true 
      } 
    })
      .then(stream => {
        console.log('Got local stream:', stream);
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setConnectionStatus('connected');
      })
      .catch(err => {
        console.error('Error accessing media devices:', err);
        setConnectionStatus('error');
        alert('Unable to access camera/microphone. Please check permissions.');
      });

    // Socket event listeners
    socket.on('webrtc-offer', handleReceiveOffer);
    socket.on('webrtc-answer', handleReceiveAnswer);
    socket.on('webrtc-ice-candidate', handleReceiveIceCandidate);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);

    return () => {
      // Cleanup
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
      Object.values(peersRef.current).forEach(peer => {
        if (peer && peer.destroy) {
          peer.destroy();
        }
      });
    };
  }, [socket, roomId]);

  const createPeer = (socketId, initiator, targetUsername) => {
    console.log(`Creating peer for ${socketId}, initiator: ${initiator}`);
    
    const peer = new SimplePeer({
      initiator,
      trickle: false,
      stream: localStream,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' }
        ]
      }
    });

    peer.on('signal', (signal) => {
      console.log('Peer signal:', signal.type, 'for', socketId);
      if (signal.type === 'offer') {
        socketRef.current.emit('webrtc-offer', {
          offer: signal,
          roomId,
          to: socketId,
          from: socketRef.current.id
        });
      } else if (signal.type === 'answer') {
        socketRef.current.emit('webrtc-answer', {
          answer: signal,
          roomId,
          to: socketId,
          from: socketRef.current.id
        });
      }
    });

    peer.on('stream', (stream) => {
      console.log('Received stream from:', socketId);
      setPeers(prev => ({
        ...prev,
        [socketId]: { 
          ...prev[socketId], 
          stream,
          username: targetUsername || 'User'
        }
      }));
    });

    peer.on('connect', () => {
      console.log('Peer connected:', socketId);
      setConnectionStatus('connected');
    });

    peer.on('error', (err) => {
      console.error('Peer error:', err);
      setConnectionStatus('error');
    });

    peer.on('close', () => {
      console.log('Peer disconnected:', socketId);
      setPeers(prev => {
        const newPeers = { ...prev };
        delete newPeers[socketId];
        return newPeers;
      });
    });

    return peer;
  };

  const handleUserJoined = (data) => {
    console.log('User joined:', data);
    if (data.socketId !== socketRef.current.id && localStream) {
      const peer = createPeer(data.socketId, true, data.username);
      peersRef.current[data.socketId] = peer;
    }
  };

  const handleUserLeft = (data) => {
    console.log('User left:', data);
    if (peersRef.current[data.socketId]) {
      peersRef.current[data.socketId].destroy();
      delete peersRef.current[data.socketId];
      setPeers(prev => {
        const newPeers = { ...prev };
        delete newPeers[data.socketId];
        return newPeers;
      });
    }
  };

  const handleReceiveOffer = ({ offer, from }) => {
    console.log('Received offer from:', from);
    const peer = createPeer(from, false);
    peer.signal(offer);
    peersRef.current[from] = peer;
  };

  const handleReceiveAnswer = ({ answer, from }) => {
    console.log('Received answer from:', from);
    if (peersRef.current[from]) {
      peersRef.current[from].signal(answer);
    }
  };

  const handleReceiveIceCandidate = ({ candidate, from }) => {
    console.log('Received ICE candidate from:', from);
    if (peersRef.current[from]) {
      peersRef.current[from].signal(candidate);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoEnabled(videoTrack.enabled);
      }
    }
  };

  const toggleAudio = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsAudioEnabled(audioTrack.enabled);
      }
    }
  };

  if (!localStream) {
    return (
      <div className="flex items-center justify-center h-48 bg-gray-100 rounded-lg">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
          <p className="text-sm text-gray-600">Loading camera...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Local Video */}
      <div className="video-container">
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className="video-element"
        />
        <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
          You
        </div>
      </div>

      {/* Remote Videos */}
      {Object.entries(peers).map(([socketId, peerData]) => (
        <div key={socketId} className="video-container">
          <video
            autoPlay
            playsInline
            ref={ref => {
              if (ref && peerData.stream) {
                ref.srcObject = peerData.stream;
              }
            }}
            className="video-element"
          />
          <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
            {peerData.username || 'User'}
          </div>
        </div>
      ))}

      {/* Controls */}
      <div className="flex justify-center space-x-4">
        <button
          onClick={toggleVideo}
          className={`p-2 rounded-full transition-colors ${
            isVideoEnabled
              ? 'bg-blue-500 text-white hover:bg-blue-600'
              : 'bg-red-500 text-white hover:bg-red-600'
          }`}
          title={isVideoEnabled ? 'Disable Video' : 'Enable Video'}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            {isVideoEnabled ? (
              <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
            ) : (
              <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
            )}
          </svg>
        </button>

        <button
          onClick={toggleAudio}
          className={`p-2 rounded-full transition-colors ${
            isAudioEnabled
              ? 'bg-blue-500 text-white hover:bg-blue-600'
              : 'bg-red-500 text-white hover:bg-red-600'
          }`}
          title={isAudioEnabled ? 'Mute Audio' : 'Unmute Audio'}
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            {isAudioEnabled ? (
              <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.814L4.383 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.383l4-4.814a1 1 0 011-.11zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
            ) : (
              <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.617.814L4.383 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.383l4-4.814a1 1 0 011-.11zM12.293 7.293a1 1 0 011.414 0L15 8.586l1.293-1.293a1 1 0 111.414 1.414L16.414 10l1.293 1.293a1 1 0 01-1.414 1.414L15 11.414l-1.293 1.293a1 1 0 01-1.414-1.414L13.586 10l-1.293-1.293a1 1 0 010-1.414z" clipRule="evenodd" />
            )}
          </svg>
        </button>
      </div>

      <div className="text-center text-xs text-gray-500">
        <p>Click and hold the voice button to speak to AI</p>
        <p>Use video controls to manage your camera and microphone</p>
      </div>
    </div>
  );
};

export default WebRTCVideo;
