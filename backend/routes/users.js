const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const { UserModel, FriendModel } = require('../db');

// Get current user profile
router.get('/profile', authenticate, (req, res) => {
  const user = UserModel.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// Update profile
router.put('/profile', authenticate, (req, res) => {
  try {
    const { firstName, lastName, bio, theme } = req.body;
    const data = {};
    if (firstName) data.first_name = firstName;
    if (lastName) data.last_name = lastName;
    if (bio !== undefined) data.bio = bio;
    if (theme) data.theme = theme;

    UserModel.updateProfile(req.userId, data);
    const user = UserModel.findById(req.userId);
    res.json({ message: 'Profile updated', user });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Search users
router.get('/search', authenticate, (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  const users = UserModel.searchUsers(q, req.userId);
  res.json(users);
});

// Friend requests - must be defined BEFORE /:id to avoid route conflicts
router.get('/friends/requests', authenticate, (req, res) => {
  const requests = FriendModel.getPendingRequests(req.userId);
  res.json(requests);
});

router.get('/friends/sent', authenticate, (req, res) => {
  const requests = FriendModel.getSentRequests(req.userId);
  res.json(requests);
});

router.get('/friends', authenticate, (req, res) => {
  const contacts = FriendModel.getContacts(req.userId);
  res.json(contacts);
});

router.post('/friends/request', authenticate, (req, res) => {
  const { receiverId } = req.body;
  if (!receiverId || receiverId === req.userId) {
    return res.status(400).json({ error: 'Invalid request' });
  }
  FriendModel.sendRequest(req.userId, receiverId);
  res.json({ message: 'Friend request sent' });
});

router.post('/friends/accept', authenticate, (req, res) => {
  const { senderId } = req.body;
  FriendModel.acceptRequest(senderId, req.userId);
  res.json({ message: 'Friend request accepted' });
});

router.post('/friends/reject', authenticate, (req, res) => {
  const { senderId } = req.body;
  FriendModel.rejectRequest(senderId, req.userId);
  res.json({ message: 'Friend request rejected' });
});

// Get all users (except self)
router.get('/', authenticate, (req, res) => {
  const users = UserModel.getAllUsers(req.userId);
  res.json(users);
});

// Get user by ID — keep this LAST to avoid catching /friends, /search, etc.
router.get('/:id', authenticate, (req, res) => {
  const user = UserModel.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

module.exports = router;
