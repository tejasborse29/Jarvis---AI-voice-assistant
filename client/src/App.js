import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import './App.css';
import ChatPanel from './components/ChatPanel';
import WorkspaceArea from './components/WorkspaceArea';
import AIResponsePanel from './components/AIResponsePanel';
import VoiceControls from './components/VoiceControls';
import WebRTCVideo from './components/WebRTCVideo';
import CollaborativeWhiteboard from './components/CollaborativeWhiteboard';
import ScreenCapture from './components/ScreenCapture';
import RoomJoin from './components/RoomJoin';
import ErrorBoundary from './components/ErrorBoundary';

const App = () => {
  const [socket, setSocket] = useState(null);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [username, setUsername] = useState('');
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [workspaceContent, setWorkspaceContent] = useState('');
  const [aiResponses, setAiResponses] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [showVideo, setShowVideo] = useState(false);
  const [showWhiteboard, setShowWhiteboard] = useState(false);
  const [showScreenCapture, setShowScreenCapture] = useState(false);
  const [activeTab, setActiveTab] = useState('workspace');
  const [screenAnalysis, setScreenAnalysis] = useState(null);
  const [isJarvisSpeaking, setIsJarvisSpeaking] = useState(false);

  useEffect(() => {
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to server');
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
      console.log('Disconnected from server');
    });

    newSocket.on('room-joined', (data) => {
      setCurrentRoom(data.roomId);
      setUsers(data.users);
      setMessages(data.messages || []);
      setWorkspaceContent(data.workspace || '');
    });

    newSocket.on('user-joined', (data) => {
      setUsers(prev => [...prev, data]);
    });

    newSocket.on('user-left', (data) => {
      setUsers(prev => prev.filter(user => user.socketId !== data.socketId));
    });

    newSocket.on('new-message', (message) => {
      setMessages(prev => [...prev, message]);
    });

    newSocket.on('ai-response', (response) => {
      setAiResponses(prev => [...prev, response]);
      
      // Make JARVIS speak for chat responses
      if (response.voiceResponse) {
        speakJarvisResponse(response.voiceResponse);
      }
    });

    newSocket.on('workspace-sync', (data) => {
      setWorkspaceContent(data.content);
    });

    newSocket.on('screen-analysis', (data) => {
      setScreenAnalysis(data.analysis);
    });

    newSocket.on('screenshot-analysis', (data) => {
      setScreenAnalysis(data.analysis);
      // You could show a notification or update UI with screenshot analysis
    });

    newSocket.on('voice-response', (data) => {
      console.log('🎤 JARVIS voice response received:', data);
      
      // Add to AI responses for display
      const aiResponse = {
        id: Date.now(),
        username: 'JARVIS',
        message: data.response,
        suggestions: data.suggestions || [],
        timestamp: new Date(),
        type: 'ai',
        voiceResponse: data.voiceResponse,
        confidence: data.confidence
      };
      
      setAiResponses(prev => [...prev, aiResponse]);
      
      // Speak the response immediately
      if (data.voiceResponse) {
        speakJarvisResponse(data.voiceResponse);
      }
    });

    return () => {
      newSocket.close();
    };
  }, []);

  const joinRoom = (roomId, username) => {
    if (socket) {
      setUsername(username);
      socket.emit('join-room', { roomId, username });
    }
  };

  const sendMessage = (message) => {
    if (socket && currentRoom) {
      socket.emit('chat-message', { message, roomId: currentRoom });
    }
  };

  const updateWorkspace = (content) => {
    if (socket && currentRoom) {
      setWorkspaceContent(content);
      socket.emit('workspace-update', { content, roomId: currentRoom });
    }
  };

  const sendVoiceCommand = (command) => {
    if (socket && currentRoom) {
      // FORCE stop JARVIS from speaking when user wants to give new command
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setIsJarvisSpeaking(false);
        console.log('💯 FORCE STOPPED JARVIS for new command');
      }
      
      socket.emit('voice-command', { command, roomId: currentRoom });
      console.log('🎤 Voice command sent:', command);
    }
  };

  // Centralized function to handle JARVIS speech
  const speakJarvisResponse = (text) => {
    if (!text || !window.speechSynthesis) return;
    
    // Stop any current speech immediately
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    
    // Small delay to ensure cancellation is processed
    setTimeout(() => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.pitch = 1.1;
      utterance.volume = 0.9;
      utterance.lang = 'en-US';
      
      // Choose the best available voice
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(voice => 
        voice.name.includes('Microsoft') || 
        voice.name.includes('Google') ||
        voice.name.includes('Samantha') ||
        (voice.lang === 'en-US' && voice.localService)
      ) || voices.find(voice => voice.lang.startsWith('en'));
      
      if (preferredVoice) {
        utterance.voice = preferredVoice;
        console.log('🎤 Using voice:', preferredVoice.name);
      }
      
      utterance.onstart = () => {
        console.log('🗣️ JARVIS is speaking:', text);
        setIsJarvisSpeaking(true);
      };
      
      utterance.onend = () => {
        console.log('✅ JARVIS finished speaking');
        setIsJarvisSpeaking(false);
      };
      
      utterance.onerror = (event) => {
        console.log('⚠️ Speech synthesis interrupted or error:', event.error);
        setIsJarvisSpeaking(false);
      };
      
      window.speechSynthesis.speak(utterance);
    }, 100);
  };

  // Function to stop JARVIS from speaking (for interruption)
  const stopJarvisSpeaking = () => {
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsJarvisSpeaking(false);
      console.log('🚫 JARVIS speech FORCE STOPPED by user');
      
      // Force stop all speech synthesis
      setTimeout(() => {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
        }
      }, 100);
    }
  };

  if (!currentRoom) {
    return <RoomJoin onJoinRoom={joinRoom} />;
  }

  return (
    <div className="app-container">
      {/* Clean Solid Header */}
      <header className="app-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <h1 className="header-title">
                🤖 JARVIS - AI Assistant
              </h1>
              <div className={`status-dot ${isConnected ? 'status-connected' : 'status-disconnected'}`}></div>
              {isJarvisSpeaking && (
                <div className="speaking-indicator">
                  <div className="pulse-dot"></div>
                  <span className="text-sm font-medium">JARVIS Speaking...</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-6">
              <div className="text-sm text-white font-medium">
                Room: <span className="font-bold">{currentRoom}</span>
              </div>
              <div className="text-sm text-white font-medium">
                Users: <span className="font-bold">{users.length}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowVideo(!showVideo)}
                  className={`btn-primary ${showVideo ? 'active' : ''}`}
                >
                  📹 Video
                </button>
                <button
                  onClick={() => setShowWhiteboard(!showWhiteboard)}
                  className={`btn-primary ${showWhiteboard ? 'active' : ''}`}
                >
                  🎨 Whiteboard
                </button>
                <button
                  onClick={() => setShowScreenCapture(!showScreenCapture)}
                  className={`btn-primary ${showScreenCapture ? 'active' : ''}`}
                >
                  🖥️ Screen AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - 2x2 EQUAL GRID LAYOUT */}
      <div style={{
        maxWidth: '1200px', 
        margin: '0 auto', 
        padding: '16px', 
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gridTemplateRows: '1fr 1fr',
        gap: '16px', 
        height: 'calc(100vh - 90px)'
      }}>
        
        {/* TOP LEFT: JARVIS Voice Controls */}
        <ErrorBoundary>
          <div className="solid-card" style={{
            width: '100%', 
            height: '100%',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <div className="card-header">
              🎤 JARVIS Voice Assistant
            </div>
            <div className="card-content" style={{flex: '1 1 auto', overflow: 'auto'}}>
              <VoiceControls
                onVoiceCommand={sendVoiceCommand}
                username={username}
                onStopSpeaking={stopJarvisSpeaking}
                jarvisSpeaking={isJarvisSpeaking}
              />
            </div>
          </div>
        </ErrorBoundary>

        {/* TOP RIGHT: Workspace Area */}
        <div style={{
          width: '100%', 
          height: '100%',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Tab Navigation */}
          <div className="tab-container mb-4">
            <button
              onClick={() => setActiveTab('workspace')}
              className={`tab-button ${activeTab === 'workspace' ? 'active' : ''}`}
            >
              📝 Workspace
            </button>
            {showWhiteboard && (
              <button
                onClick={() => setActiveTab('whiteboard')}
                className={`tab-button ${activeTab === 'whiteboard' ? 'active' : ''}`}
              >
                🎨 Whiteboard
              </button>
            )}
            {showVideo && (
              <button
                onClick={() => setActiveTab('video')}
                className={`tab-button ${activeTab === 'video' ? 'active' : ''}`}
              >
                📹 Video
              </button>
            )}
            {showScreenCapture && (
              <button
                onClick={() => setActiveTab('screen')}
                className={`tab-button ${activeTab === 'screen' ? 'active' : ''}`}
              >
                🖥️ Screen AI
              </button>
            )}
          </div>

          {/* Tab Content */}
          <div style={{flex: '1 1 auto', overflow: 'hidden'}}>
            {activeTab === 'workspace' && (
              <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
                <div className="card-header">📝 Collaborative Workspace</div>
                <div className="card-content" style={{flex: '1 1 auto', overflow: 'auto'}}>
                  <WorkspaceArea
                    content={workspaceContent}
                    onContentChange={updateWorkspace}
                    users={users}
                  />
                </div>
              </div>
            )}
            
            {activeTab === 'whiteboard' && showWhiteboard && (
              <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
                <div className="card-header">🎨 Interactive Whiteboard</div>
                <div className="card-content" style={{flex: '1 1 auto', overflow: 'auto'}}>
                  <CollaborativeWhiteboard
                    socket={socket}
                    roomId={currentRoom}
                    username={username}
                  />
                </div>
              </div>
            )}
            
            {activeTab === 'video' && showVideo && (
              <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
                <div className="card-header">📹 Video Communication</div>
                <div className="card-content" style={{flex: '1 1 auto', overflow: 'auto'}}>
                  <WebRTCVideo socket={socket} roomId={currentRoom} username={username} />
                </div>
              </div>
            )}
            
            {activeTab === 'screen' && showScreenCapture && (
              <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
                <div className="card-header">🖥️ Screen Analysis</div>
                <div className="card-content" style={{flex: '1 1 auto', overflow: 'auto'}}>
                  <ScreenCapture
                    socket={socket}
                    roomId={currentRoom}
                    username={username}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM LEFT: Team Chat */}
        <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
          <div className="card-header">
            💬 Team Chat
          </div>
          <div style={{flex: '1 1 auto', overflow: 'hidden'}}>
            <ChatPanel
              messages={messages}
              onSendMessage={sendMessage}
              username={username}
              users={users}
            />
          </div>
        </div>

        {/* BOTTOM RIGHT: AI Responses */}
        <div className="solid-card" style={{width: '100%', height: '100%', display: 'flex', flexDirection: 'column'}}>
          <div className="card-header">
            🤖 JARVIS AI Responses
          </div>
          <div style={{flex: '1 1 auto', overflow: 'hidden'}}>
            <AIResponsePanel
              responses={aiResponses}
              username={username}
              screenAnalysis={screenAnalysis}
            />
          </div>
        </div>
        
      </div>
    </div>
  );
};

export default App;
