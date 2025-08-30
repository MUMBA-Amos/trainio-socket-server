const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Store connected users
const connectedUsers = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Authenticate user
  socket.on('authenticate', (data) => {
    const { userId, token } = data;
    if (userId) {
      socket.userId = userId;
      connectedUsers.set(userId, socket.id);
      socket.join(`user:${userId}`);
      console.log('User authenticated:', userId);
    }
  });

  // Join conversation room
  socket.on('conversation:join', (data) => {
    const { conversation_id } = data;
    socket.join(`conversation:${conversation_id}`);
    console.log(`User ${socket.userId} joined conversation: ${conversation_id}`);
  });

  // Leave conversation room
  socket.on('conversation:leave', (data) => {
    const { conversation_id } = data;
    socket.leave(`conversation:${conversation_id}`);
    console.log(`User ${socket.userId} left conversation: ${conversation_id}`);
  });

  // Handle new messages
  socket.on('message:send', (message) => {
    console.log('Message received:', message);
    
    // Broadcast to conversation room
    socket.to(`conversation:${message.conversation_id}`).emit('message:new', {
      ...message,
      id: Date.now().toString(), // Generate temporary ID
      created_at: new Date().toISOString(),
      read: false
    });
  });

  // Handle typing indicators
  socket.on('typing:start', (data) => {
    socket.to(`conversation:${data.conversation_id}`).emit('typing:start', {
      ...data,
      user_id: socket.userId
    });
  });

  socket.on('typing:stop', (data) => {
    socket.to(`conversation:${data.conversation_id}`).emit('typing:stop', {
      ...data,
      user_id: socket.userId
    });
  });

  // Handle read receipts
  socket.on('message:read', (data) => {
    socket.to(`conversation:${data.conversation_id}`).emit('message:read', data);
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    if (socket.userId) {
      connectedUsers.delete(socket.userId);
      console.log('User disconnected:', socket.userId);
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Socket.io server running on port ${PORT}`);
});
