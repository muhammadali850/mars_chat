const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/auth');
const { PremiumModel, UserModel } = require('../db');

// Get all premium plans
router.get('/plans', (req, res) => {
  try {
    const plans = PremiumModel.getPlans();
    res.json(plans);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get plans' });
  }
});

// Purchase premium plan
router.post('/purchase/:planId', authenticate, (req, res) => {
  try {
    const plan = PremiumModel.purchasePlan(req.userId, req.params.planId);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }
    const user = UserModel.findById(req.userId);
    res.json({ message: `🎉 Premium "${plan.name}" activated!`, plan, user });
  } catch (error) {
    res.status(500).json({ error: 'Purchase failed' });
  }
});

// Get user premium status
router.get('/status', authenticate, (req, res) => {
  const user = UserModel.findById(req.userId);
  res.json({
    premium_type: user.premium_type,
    premium_expires: user.premium_expires,
    is_premium: user.premium_type !== 'free'
  });
});

module.exports = router;
