import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const PLANS = [
  {
    id: 1,
    name: 'Basic',
    price: 5,
    icon: '🚀',
    color: '#10B981',
    features: ['5GB Cloud Storage', 'Basic Stickers', 'Text Messaging', 'Profile Customization', 'Standard Support']
  },
  {
    id: 2,
    name: 'Silver',
    price: 20,
    icon: '🥈',
    color: '#8B9DC3',
    popular: true,
    features: ['20GB Cloud Storage', 'All Stickers Pack', 'Custom Themes', 'Voice Messages', 'GIF Support', 'Priority Support']
  },
  {
    id: 3,
    name: 'Gold',
    price: 50,
    icon: '🥇',
    color: '#F59E0B',
    features: ['50GB Cloud Storage', 'All Stickers Pack', 'Custom Themes', 'Voice Messages', 'GIF Search Access', 'Premium Badge', 'Extended Message History']
  },
  {
    id: 4,
    name: 'Diamond',
    price: 100,
    icon: '💎',
    color: '#6366F1',
    diamond: true,
    features: ['Unlimited Storage', 'All Features', 'Priority Support 24/7', 'AI Bot Access', 'Custom Emojis', 'Early Feature Access', 'Exclusive Mars Badge']
  }
];

export default function PremiumPage() {
  const { user, token, API_URL, updateUser } = useAuth();
  const navigate = useNavigate();
  const [plans] = useState(PLANS);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handlePurchase = async (planId) => {
    setLoading(true);
    setMessage('');
    try {
      const res = await axios.post(`${API_URL}/premium/purchase/${planId}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      updateUser(res.data.user);
      setMessage(`🎉 ${res.data.message}`);
    } catch (err) {
      setMessage('❌ Purchase failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="premium-page">
      <button className="back-btn" onClick={() => navigate('/')}>
        <i className="fas fa-arrow-left"></i> Back to Chat
      </button>

      <div className="premium-header">
        <h1>Upgrade to Premium</h1>
        <p>Choose the perfect plan for your needs and unlock amazing features</p>
      </div>

      {message && (
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div className={message.includes('❌') ? 'error-message' : 'success-message'} style={{ display: 'inline-flex' }}>
            {message}
          </div>
        </div>
      )}

      <div className="premium-grid">
        {plans.map(plan => {
          const isCurrentPlan = user?.premium_type === plan.name.toLowerCase();
          return (
            <div
              key={plan.id}
              className={`premium-card ${plan.popular ? 'popular' : ''} ${plan.diamond ? 'diamond' : ''}`}
              style={{ '--card-accent': plan.color }}
            >
              <div className="premium-card-icon">{plan.icon}</div>
              <h3 className="premium-card-name">{plan.name}</h3>
              <div className="premium-card-price">
                ${plan.price}<span>/month</span>
              </div>
              <div className="premium-card-duration">Billed monthly</div>
              <ul className="premium-card-features">
                {plan.features.map((feature, i) => (
                  <li key={i}>
                    <i className="fas fa-check"></i> {feature}
                  </li>
                ))}
              </ul>
              <button
                className={`btn btn-block ${isCurrentPlan ? 'btn-success' : 'btn-primary'}`}
                onClick={() => handlePurchase(plan.id)}
                disabled={loading || isCurrentPlan}
              >
                {isCurrentPlan ? (
                  <><i className="fas fa-check"></i> Current Plan</>
                ) : (
                  <><i className="fas fa-crown"></i> Subscribe</>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
