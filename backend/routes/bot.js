const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const { BotModel } = require('../db');

// Get all bot commands
router.get('/commands', (req, res) => {
  const commands = BotModel.getCommands();
  res.json(commands);
});

// Process text command
router.post('/command', authenticate, (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Text is required' });

  const command = BotModel.processCommand(text.split(' ')[0]);
  if (command) {
    res.json({
      recognized: true,
      command: command.command,
      action: command.action,
      description: command.description,
      response: `✅ "${command.command}" command recognized! ${command.description}`
    });
  } else {
    res.json({
      recognized: false,
      response: `❌ Command "${text.split(' ')[0]}" not recognized. Available commands: ${BotModel.getCommands().map(c => c.command).join(', ')}`
    });
  }
});

// Generate meme (mock)
router.post('/meme', authenticate, (req, res) => {
  const { topText, bottomText, template } = req.body;
  
  // Mock meme generation - in production, use a meme API
  const memeUrl = `https://api.memegen.link/images/${template || 'doge'}/${encodeURIComponent(topText || '')}/${encodeURIComponent(bottomText || '')}.jpg`;
  
  res.json({
    url: memeUrl,
    topText: topText || '',
    bottomText: bottomText || '',
    template: template || 'doge'
  });
});

// Search GIFs proxy
router.get('/gif/search', authenticate, async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);

  try {
    const axios = require('axios');
    const GIPHY_API_KEY = process.env.GIPHY_API_KEY || 'YOUR_GIPHY_API_KEY';
    
    try {
      const response = await axios.get(`https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(q)}&limit=20`);
      const gifs = response.data.data.map(g => ({
        id: g.id,
        url: g.images.fixed_height.url,
        original: g.images.original.url,
        title: g.title
      }));
      res.json(gifs);
    } catch (e) {
      // Fallback mock data
      res.json([
        { id: '1', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', title: 'Funny' },
        { id: '2', url: 'https://media.giphy.com/media/3o7aD2saalBwwftBIY/giphy.gif', title: 'Cool' },
        { id: '3', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', title: 'Awesome' }
      ]);
    }
  } catch (error) {
    res.status(500).json({ error: 'GIF search failed' });
  }
});

// Voice bot process
router.post('/voice', authenticate, (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Text is required' });

  const command = BotModel.processCommand(text.split(' ')[0]);
  res.json({
    text,
    recognized: !!command,
    command: command ? command.command : null,
    action: command ? command.action : null,
    description: command ? command.description : 'Command not recognized',
    response: command 
      ? `✅ "${command.command}" command recognized! ${command.description}`
      : `❌ Command not recognized. Try: gif, meme, help, theme`
  });
});

module.exports = router;
