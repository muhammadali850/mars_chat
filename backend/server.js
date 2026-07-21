const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const { initDatabase, UserModel, ChatModel, MessageModel, FriendModel, PremiumModel, BotModel } = require('./db');
const dbInternal = require('./db_internal');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const chatRoutes = require('./routes/chats');
const messageRoutes = require('./routes/messages');
const premiumRoutes = require('./routes/premium');
const uploadRoutes = require('./routes/upload');
const botRoutes = require('./routes/bot');
const githubRoutes = require('./routes/github');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Ensure upload directories exist
const uploadDir = path.join(__dirname, process.env.UPLOAD_DIR || 'uploads');
['avatars', 'gifs', 'voice', 'stickers'].forEach(dir => {
  const dirPath = path.join(uploadDir, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static(uploadDir));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/bot', botRoutes);
app.use('/api/auth/github', githubRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.io
const onlineUsers = new Map();

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error('Authentication required'));
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    socket.username = decoded.username;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.userId;
  console.log(`🔵 User ${userId} connected`);

  // Update user status
  UserModel.updateProfile(userId, { status: 'online' });
  onlineUsers.set(userId, socket.id);
  
  // Join user to their personal room
  socket.join(`user:${userId}`);

  // Broadcast online status
  io.emit('user:status', { userId, status: 'online' });

  // Join chat rooms
  socket.on('chat:join', (chatId) => {
    socket.join(`chat:${chatId}`);
  });

  // Leave chat room
  socket.on('chat:leave', (chatId) => {
    socket.leave(`chat:${chatId}`);
  });

  // Send message
  socket.on('message:send', (data) => {
    try {
      const { chatId, content, type = 'text', fileUrl, fileSize } = data;
      
      if (!chatId || (!content && !fileUrl)) return;

      const messageId = MessageModel.create(chatId, userId, content, type, fileUrl, fileSize);
      const msgData = dbInternal.getMessageWithSender(messageId);

      if (msgData) {
        io.to(`chat:${chatId}`).emit('message:new', msgData);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  // Typing indicator
  socket.on('chat:typing', ({ chatId, isTyping }) => {
    socket.to(`chat:${chatId}`).emit('chat:typing', { 
      chatId, 
      userId, 
      isTyping,
      username: socket.username 
    });
  });

  // Mark messages as read
  socket.on('message:read', ({ chatId }) => {
    MessageModel.markAllRead(chatId, userId);
    io.to(`chat:${chatId}`).emit('message:read', { chatId, userId });
  });

  // Delete message - only sender can delete their own message
  socket.on('message:delete', ({ messageId, chatId }) => {
    try {
      const senderId = MessageModel.getMessageSender(messageId);
      if (senderId !== userId) {
        return socket.emit('error', { message: 'You can only delete your own messages' });
      }
      MessageModel.deleteMessage(messageId);
      io.to(`chat:${chatId}`).emit('message:deleted', { messageId, chatId });
    } catch (error) {
      console.error('Error deleting message:', error);
      socket.emit('error', { message: 'Failed to delete message' });
    }
  });

  // Friend request
  socket.on('friend:request', ({ receiverId }) => {
    if (receiverId === userId) return;
    FriendModel.sendRequest(userId, receiverId);
    io.to(`user:${receiverId}`).emit('friend:request_received', { 
      senderId: userId,
      sender_name: socket.username 
    });
  });

  socket.on('friend:accept', ({ senderId }) => {
    FriendModel.acceptRequest(senderId, userId);
    io.to(`user:${senderId}`).emit('friend:accepted', { userId });
    io.to(`user:${userId}`).emit('friend:request_updated', { senderId, status: 'accepted' });
  });

  socket.on('friend:reject', ({ senderId }) => {
    FriendModel.rejectRequest(senderId, userId);
    io.to(`user:${userId}`).emit('friend:request_updated', { senderId, status: 'rejected' });
  });

  // Bot events
  socket.on('bot:gif_search', ({ query }) => {
    try {
      const mockGifs = [
        { id: '1', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', title: 'Coding' },
        { id: '2', url: 'https://media.giphy.com/media/3o7aD2saalBwwftBIY/giphy.gif', title: 'Celebration' },
        { id: '3', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', title: 'Dance' },
        { id: '4', url: 'https://media.giphy.com/media/3o7aD2saalBwwftBIY/giphy.gif', title: 'Fun' },
        { id: '5', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', title: 'Awesome' }
      ];
      socket.emit('bot:gif_results', { query, gifs: mockGifs });
    } catch (error) {
      console.error('GIF search error:', error);
      socket.emit('error', { message: 'GIF search failed' });
    }
  });

  // Voice bot process
  socket.on('bot:voice_command', ({ text }) => {
    try {
      const command = BotModel.processCommand(text.split(' ')[0]);
      socket.emit('bot:command_result', { 
        text,
        recognized: !!command,
        action: command ? command.action : null,
        description: command ? command.description : 'Command not recognized',
        response: command 
          ? `✅ "${command.command}" command recognized! ${command.description}`
          : `❌ Command "${text.split(' ')[0]}" not recognized. Type "help" for available commands.`
      });
    } catch (error) {
      console.error('Voice command error:', error);
      socket.emit('error', { message: 'Voice command failed' });
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`🔴 User ${userId} disconnected`);
    UserModel.updateProfile(userId, { status: 'offline' });
    onlineUsers.delete(userId);
    io.emit('user:status', { userId, status: 'offline' });
  });
});

// Start server after DB is ready
async function startServer() {
  try {
    await initDatabase();
    
    const PORT = process.env.PORT || 3001;
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Mars Chat Server running on port ${PORT}`);
      console.log(`📡 WebSocket server ready`);
      console.log(`🌐 API: http://localhost:${PORT}/api`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
