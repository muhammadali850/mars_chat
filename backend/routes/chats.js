const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const { ChatModel, UserModel } = require('../db');

// Get all chats for user
router.get('/', authenticate, (req, res) => {
  try {
    const chats = ChatModel.getUserChats(req.userId);
    const enrichedChats = chats.map(chat => {
      const info = ChatModel.getChatInfo(chat.id, req.userId);
      return { ...chat, ...info };
    });
    res.json(enrichedChats);
  } catch (error) {
    console.error('Get chats error:', error);
    res.status(500).json({ error: 'Failed to get chats' });
  }
});

// Get single chat info
router.get('/:id', authenticate, (req, res) => {
  try {
    const chat = ChatModel.getChatInfo(req.params.id, req.userId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    res.json(chat);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get chat' });
  }
});

// Create or get private chat
router.post('/private', authenticate, (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId || userId === req.userId) {
      return res.status(400).json({ error: 'Invalid user' });
    }
    const chatId = ChatModel.createPrivateChat(req.userId, userId);
    const chat = ChatModel.getChatInfo(chatId, req.userId);
    res.json(chat);
  } catch (error) {
    console.error('Create private chat error:', error);
    res.status(500).json({ error: 'Failed to create chat' });
  }
});

// Create group chat
router.post('/group', authenticate, (req, res) => {
  try {
    const { name, description, members } = req.body;
    if (!name || !members || !Array.isArray(members)) {
      return res.status(400).json({ error: 'Name and members are required' });
    }
    const chatId = ChatModel.createGroupChat(name, description || '', req.userId, members);
    const chat = ChatModel.getChatInfo(chatId, req.userId);
    res.status(201).json(chat);
  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Failed to create group' });
  }
});

// Add member to group
router.post('/:id/members', authenticate, (req, res) => {
  try {
    const { userId } = req.body;
    ChatModel.addMember(req.params.id, userId);
    res.json({ message: 'Member added' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// Remove member from group
router.delete('/:id/members/:userId', authenticate, (req, res) => {
  try {
    ChatModel.removeMember(req.params.id, parseInt(req.params.userId));
    res.json({ message: 'Member removed' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// Get chat members
router.get('/:id/members', authenticate, (req, res) => {
  try {
    const members = ChatModel.getChatMembers(req.params.id);
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get members' });
  }
});

// Set or change chat password
router.put('/:id/password', authenticate, (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const chat = ChatModel.getChatInfo(req.params.id, req.userId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (chat.type !== 'group') return res.status(400).json({ error: 'Only group chats can have passwords' });
    
    // Check if user is admin of the group
    const members = ChatModel.getChatMembers(req.params.id);
    const currentUser = members.find(m => m.id === req.userId);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can set password' });
    }

    ChatModel.setPassword(req.params.id, password);
    res.json({ message: 'Password set successfully' });
  } catch (error) {
    console.error('Set password error:', error);
    res.status(500).json({ error: 'Failed to set password' });
  }
});

// Remove chat password
router.delete('/:id/password', authenticate, (req, res) => {
  try {
    const chat = ChatModel.getChatInfo(req.params.id, req.userId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (chat.type !== 'group') return res.status(400).json({ error: 'Only group chats can have passwords' });

    const members = ChatModel.getChatMembers(req.params.id);
    const currentUser = members.find(m => m.id === req.userId);
    if (!currentUser || currentUser.role !== 'admin') {
      return res.status(403).json({ error: 'Only group admins can remove password' });
    }

    ChatModel.removePassword(req.params.id);
    res.json({ message: 'Password removed successfully' });
  } catch (error) {
    console.error('Remove password error:', error);
    res.status(500).json({ error: 'Failed to remove password' });
  }
});

// Verify chat password and join
router.post('/:id/verify-password', authenticate, (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ error: 'Password is required' });
    }

    const chat = ChatModel.getChatInfo(req.params.id, req.userId);
    if (!chat) return res.status(404).json({ error: 'Chat not found' });
    if (chat.type !== 'group') return res.status(400).json({ error: 'Only group chats can have passwords' });
    if (!ChatModel.hasPassword(req.params.id)) return res.status(400).json({ error: 'Chat does not have a password' });

    const valid = ChatModel.verifyPassword(req.params.id, password);
    if (!valid) {
      return res.status(403).json({ error: 'Incorrect password' });
    }

    // Add user to chat if not already a member
    const members = ChatModel.getChatMembers(req.params.id);
    const isMember = members.some(m => m.id === req.userId);
    if (!isMember) {
      ChatModel.addMember(req.params.id, req.userId);
    }

    const updatedChat = ChatModel.getChatInfo(req.params.id, req.userId);
    res.json({ message: 'Password verified, joined chat', chat: updatedChat });
  } catch (error) {
    console.error('Verify password error:', error);
    res.status(500).json({ error: 'Failed to verify password' });
  }
});

// Get password-protected groups that user hasn't joined
router.get('/protected/discover', authenticate, (req, res) => {
  try {
    const userChats = ChatModel.getUserChats(req.userId);
    const joinedIds = userChats.map(c => c.id);
    const protectedChats = ChatModel.getPasswordProtectedChats(joinedIds);
    
    // Add creator names
    const enriched = protectedChats.map(chat => {
      const creator = UserModel.findById(chat.created_by);
      return {
        ...chat,
        creatorName: creator ? `${creator.first_name} ${creator.last_name}` : 'Unknown'
      };
    });
    
    res.json(enriched);
  } catch (error) {
    console.error('Discover protected chats error:', error);
    res.status(500).json({ error: 'Failed to discover chats' });
  }
});

module.exports = router;
