const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const { MessageModel } = require('../db');
const dbInternal = require('../db_internal');

// Get messages for a chat
router.get('/:chatId', authenticate, (req, res) => {
  try {
    const { chatId } = req.params;
    const { limit = 50, before } = req.query;
    const messages = MessageModel.getMessages(chatId, parseInt(limit), before || null);
    res.json(messages);
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Failed to get messages' });
  }
});

// Send message (REST fallback)
router.post('/:chatId', authenticate, (req, res) => {
  try {
    const { chatId } = req.params;
    const { content, type, fileUrl, fileSize } = req.body;
    
    if (!content && !fileUrl) {
      return res.status(400).json({ error: 'Content is required' });
    }

    const messageId = MessageModel.create(
      chatId, 
      req.userId, 
      content, 
      type || 'text', 
      fileUrl, 
      fileSize
    );
    
    const message = dbInternal.getMessageWithSender(messageId);

    res.status(201).json(message);
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// Delete message - only sender can delete their own message
router.delete('/:messageId', authenticate, (req, res) => {
  try {
    const senderId = MessageModel.getMessageSender(req.params.messageId);
    if (!senderId) {
      return res.status(404).json({ error: 'Message not found' });
    }
    if (senderId !== req.userId) {
      return res.status(403).json({ error: 'You can only delete your own messages' });
    }
    MessageModel.deleteMessage(req.params.messageId);
    res.json({ message: 'Message deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

// Mark messages as read
router.post('/:chatId/read', authenticate, (req, res) => {
  try {
    MessageModel.markAllRead(req.params.chatId, req.userId);
    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark as read' });
  }
});

module.exports = router;
