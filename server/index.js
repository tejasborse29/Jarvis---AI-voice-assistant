const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const JarvisAI = require('./jarvis-ai');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Store active users and rooms
const users = new Map();
const rooms = new Map();

// AI Assistant is now imported from separate file

const jarvis = new JarvisAI();

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join room
  socket.on('join-room', (data) => {
    const { roomId, username } = data;
    
    socket.join(roomId);
    users.set(socket.id, { username, roomId, socketId: socket.id });
    
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        users: new Set(),
        workspace: '',
        messages: []
      });
    }
    
    rooms.get(roomId).users.add(socket.id);
    
    socket.emit('room-joined', {
      roomId,
      users: Array.from(rooms.get(roomId).users).map(id => users.get(id)),
      workspace: rooms.get(roomId).workspace,
      messages: rooms.get(roomId).messages
    });
    
    socket.to(roomId).emit('user-joined', {
      username,
      socketId: socket.id
    });
  });

  // Handle chat messages
  socket.on('chat-message', async (data) => {
    const { message, roomId } = data;
    const user = users.get(socket.id);
    
    if (!user) return;
    
    const messageData = {
      id: Date.now(),
      username: user.username,
      message,
      timestamp: new Date(),
      type: 'user'
    };
    
    rooms.get(roomId).messages.push(messageData);
    
    // Process with Jarvis AI
    const aiResponse = await jarvis.processVoiceCommand(message, roomId, user.username);
    
    const aiMessageData = {
      id: Date.now() + 1,
      username: 'JARVIS',
      message: aiResponse.response,
      suggestions: aiResponse.suggestions,
      timestamp: new Date(),
      type: 'ai',
      voiceResponse: aiResponse.voiceResponse,
      confidence: aiResponse.confidence
    };
    
    rooms.get(roomId).messages.push(aiMessageData);
    
    io.to(roomId).emit('new-message', messageData);
    io.to(roomId).emit('ai-response', aiMessageData);
  });

  // Handle workspace updates
  socket.on('workspace-update', (data) => {
    const { content, roomId } = data;
    const user = users.get(socket.id);
    
    if (!user) return;
    
    rooms.get(roomId).workspace = content;
    socket.to(roomId).emit('workspace-sync', {
      content,
      updatedBy: user.username,
      timestamp: new Date()
    });
  });

  // Handle voice commands with Jarvis
  socket.on('voice-command', async (data) => {
    const { command, roomId } = data;
    const user = users.get(socket.id);
    
    if (!user) return;
    
    console.log(`🎤 ===== VOICE COMMAND PROCESSING =====`);
    console.log(`🎤 Command: "${command}" from ${user.username}`);
    console.log(`🎤 Room ID: ${roomId}`);
    
    try {
      const aiResponse = await jarvis.processVoiceCommand(command, roomId, user.username);
      
      console.log(`🤖 AI Response Generated:`, {
        response: aiResponse.response.substring(0, 100) + '...',
        confidence: aiResponse.confidence,
        suggestions: aiResponse.suggestions?.length || 0
      });
      
      socket.emit('voice-response', {
        response: aiResponse.response,
        voiceResponse: aiResponse.voiceResponse,
        suggestions: aiResponse.suggestions,
        confidence: aiResponse.confidence,
        timestamp: new Date()
      });
      
      console.log(`✅ Voice response sent to client`);
    } catch (error) {
      console.error(`❌ Error processing voice command:`, error);
      
      // Send error fallback
      socket.emit('voice-response', {
        response: "I apologize, sir. I'm experiencing technical difficulties. Please try again.",
        voiceResponse: "I apologize, sir. I'm experiencing technical difficulties. Please try again.",
        suggestions: [],
        confidence: 0.1,
        timestamp: new Date()
      });
    }
  });

  // Handle WebRTC signaling
  socket.on('webrtc-offer', (data) => {
    socket.to(data.roomId).emit('webrtc-offer', {
      offer: data.offer,
      from: socket.id
    });
  });

  socket.on('webrtc-answer', (data) => {
    socket.to(data.roomId).emit('webrtc-answer', {
      answer: data.answer,
      from: socket.id
    });
  });

  socket.on('webrtc-ice-candidate', (data) => {
    socket.to(data.roomId).emit('webrtc-ice-candidate', {
      candidate: data.candidate,
      from: socket.id
    });
  });

  // Handle whiteboard drawing
  socket.on('drawing-data', (data) => {
    const user = users.get(socket.id);
    if (!user) return;
    
    socket.to(data.roomId).emit('drawing-data', {
      ...data,
      from: socket.id,
      username: user.username
    });
  });

  socket.on('whiteboard-clear', (data) => {
    const user = users.get(socket.id);
    if (!user) return;
    
    socket.to(data.roomId).emit('whiteboard-clear', {
      from: socket.id,
      username: user.username
    });
  });

  // Handle screen capture
  socket.on('screen-data', async (data) => {
    const user = users.get(socket.id);
    if (!user) return;
    
    const analysis = await jarvis.analyzeScreenForJarvis(data.imageData, user.username, data.roomId);
    
    // Send screen analysis to AI response
    socket.emit('screen-analysis', {
      analysis,
      timestamp: new Date()
    });
    
    // Optionally broadcast to room for team awareness
    socket.to(data.roomId).emit('user-screen-activity', {
      username: user.username,
      isActive: true,
      timestamp: new Date()
    });
  });

  socket.on('screenshot-captured', async (data) => {
    const user = users.get(socket.id);
    if (!user) return;
    
    const analysis = await jarvis.analyzeScreenForJarvis(data.imageData, user.username, data.roomId);
    
    socket.emit('screenshot-analysis', {
      analysis,
      screenshot: data.imageData,
      timestamp: new Date()
    });
  });

  socket.on('screen-capture-stopped', (data) => {
    const user = users.get(socket.id);
    if (!user) return;
    
    socket.to(data.roomId).emit('user-screen-activity', {
      username: user.username,
      isActive: false,
      timestamp: new Date()
    });
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      const room = rooms.get(user.roomId);
      if (room) {
        room.users.delete(socket.id);
        socket.to(user.roomId).emit('user-left', {
          username: user.username,
          socketId: socket.id
        });
      }
      users.delete(socket.id);
    }
    console.log('User disconnected:', socket.id);
  });
});

// API routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date() });
});

app.get('/api/rooms', (req, res) => {
  const roomList = Array.from(rooms.entries()).map(([id, room]) => ({
    id,
    userCount: room.users.size,
    lastActivity: new Date()
  }));
  res.json(roomList);
});

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
