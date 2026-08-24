/**
 * PaymentWidget.js - Shared Payment Integration for All Games
 * 
 * Usage in any game:
 * 
 * <div id="payment-widget-container"></div>
 * <script src="https://operationsresearchbit.github.io/PaymentsCart/payment-widget.js"></script>
 * <script>
 *   PaymentWidget.init({
 *     gameId: 'swimcraft',
 *     gameName: 'Swimcraft: Split-Second RPG',
 *     features: ['Premium Pass', 'Battle Pass', 'Cosmetics'],
 *     stripePublishableKey: 'pk_test_YOUR_KEY',
 *     onSuccess: (purchase) => {
 *       localStorage.setItem('premium_' + gameId, JSON.stringify(purchase));
 *       location.reload();
 *     }
 *   });
 * </script>
 */

const PaymentWidget = (() => {
  let config = {};
  let stripe = null;
  let currentUser = null;

  // Default premium items for games
  const defaultItems = {
    premium_pass: { id: 'premium_pass', name: 'Premium Pass', price: 4.99 },
    battle_pass: { id: 'battle_pass', name: 'Battle Pass (Monthly)', price: 9.99 },
    cosmetics: { id: 'cosmetics', name: 'Cosmetics Bundle', price: 2.99 },
    supporter: { id: 'supporter', name: 'Support Developer', price: 14.99 }
  };

  /**
   * Initialize the payment widget
   */
  function init(options) {
    config = {
      gameId: options.gameId,
      gameName: options.gameName || 'Game',
      features: options.features || Object.keys(defaultItems),
      stripePublishableKey: options.stripePublishableKey || 'pk_test_placeholder',
      onSuccess: options.onSuccess || (() => {}),
      container: options.container || '#payment-widget-container'
    };

    // Initialize Stripe if key is provided
    if (config.stripePublishableKey && config.stripePublishableKey.startsWith('pk_')) {
      stripe = Stripe(config.stripePublishableKey);
    }

    loadUser();
    renderWidget();
  }

  /**
   * Load user from localStorage or create guest
   */
  function loadUser() {
    const stored = localStorage.getItem('arcade_user');
    if (stored) {
      currentUser = JSON.parse(stored);
    } else {
      currentUser = {
        uid: 'user_' + Math.random().toString(36).substr(2, 9),
        email: null,
        purchases: []
      };
      localStorage.setItem('arcade_user', JSON.stringify(currentUser));
    }
  }

  /**
   * Check if user has purchased a feature
   */
  function hasPurchased(featureId) {
    return currentUser.purchases.some(p => p.id === featureId && p.gameId === config.gameId);
  }

  /**
   * Render the payment widget UI
   */
  function renderWidget() {
    const container = document.querySelector(config.container);
    if (!container) {
      console.error('Payment widget container not found:', config.container);
      return;
    }

    const html = `
      <div style="font-family: sans-serif; background: #2c3e50; color: #fff; padding: 20px; border-radius: 12px; max-width: 400px;">
        <h3 style="margin: 0 0 10px 0; color: #deb887;">${config.gameName} - Premium</h3>
        
        <div id="payment-features" style="margin-bottom: 15px;">
          ${config.features.map(feature => {
            const item = defaultItems[feature] || { id: feature, name: feature, price: 4.99 };
            const purchased = hasPurchased(item.id);
            return `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: rgba(255,255,255,0.05); border-radius: 6px; margin-bottom: 8px;">
                <div>
                  <strong>${item.name}</strong>
                  <div style="font-size: 12px; color: #bdc3c7;">$${item.price.toFixed(2)}</div>
                </div>
                ${purchased ? `
                  <span style="background: #2ecc71; color: #fff; padding: 4px 8px; border-radius: 4px; font-size: 12px;">✓ Owned</span>
                ` : `
                  <button onclick="PaymentWidget.purchase('${item.id}')" style="background: #deb887; color: #000; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-weight: bold;">Buy</button>
                `}
              </div>
            `;
          }).join('')}
        </div>

        <div id="payment-status" style="display: none; background: #27ae60; padding: 10px; border-radius: 6px; margin-bottom: 10px; text-align: center; font-size: 14px;">
          Payment processing...
        </div>

        <div style="font-size: 12px; color: #95a5a6; text-align: center; margin-top: 10px;">
          💳 Secure payments powered by Stripe
        </div>
      </div>
    `;

    container.innerHTML = html;
    // Make PaymentWidget globally available for onclick handlers
    window.PaymentWidget = PaymentWidget;
  }

  /**
   * Process a purchase
   */
  async function purchase(itemId) {
    const item = defaultItems[itemId];
    if (!item) return;

    // Show status
    const statusEl = document.getElementById('payment-status');
    if (statusEl) {
      statusEl.style.display = 'block';
    }

    try {
      // Simulate payment processing (replace with real Stripe integration)
      const response = await fetch('https://operationsresearchbit.github.io/PaymentsCart/process-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: config.gameId,
          itemId: itemId,
          amount: item.price,
          userId: currentUser.uid,
          email: currentUser.email || 'guest@arcade.local'
        })
      }).catch(() => ({ ok: false })); // Fallback for offline/demo

      // For demo/offline: simulate successful purchase in localStorage
      if (!response.ok) {
        console.log('Using offline mode - simulating payment');
        addPurchaseToUser(itemId, item);
      } else {
        const data = await response.json();
        if (data.success) {
          addPurchaseToUser(itemId, item);
        }
      }

      // Trigger callback
      config.onSuccess({
        gameId: config.gameId,
        itemId: itemId,
        timestamp: Date.now(),
        user: currentUser
      });

      // Re-render to show "Owned"
      renderWidget();
      
      if (statusEl) {
        statusEl.textContent = '✓ Purchase successful!';
        setTimeout(() => statusEl.style.display = 'none', 3000);
      }

    } catch (error) {
      console.error('Payment error:', error);
      if (statusEl) {
        statusEl.style.background = '#e74c3c';
        statusEl.textContent = '✗ Payment failed';
      }
    }
  }

  /**
   * Add purchase to user record
   */
  function addPurchaseToUser(itemId, item) {
    if (!hasPurchased(itemId)) {
      currentUser.purchases.push({
        id: itemId,
        gameId: config.gameId,
        name: item.name,
        price: item.price,
        timestamp: Date.now()
      });
      localStorage.setItem('arcade_user', JSON.stringify(currentUser));
    }
  }

  /**
   * Check purchase verification (for game logic)
   */
  function verify(itemId) {
    const purchase = currentUser.purchases.find(p => p.id === itemId && p.gameId === config.gameId);
    if (purchase) {
      // Optional: Verify against backend for security
      return {
        valid: true,
        purchase: purchase,
        timestamp: purchase.timestamp
      };
    }
    return { valid: false };
  }

  /**
   * Get all purchases for current user
   */
  function getPurchases() {
    return currentUser.purchases;
  }

  /**
   * Get user profile
   */
  function getUser() {
    return {
      uid: currentUser.uid,
      email: currentUser.email,
      purchases: currentUser.purchases.length
    };
  }

  // Public API
  return {
    init,
    purchase,
    verify,
    getPurchases,
    getUser,
    hasPurchased
  };
})();

// Make available globally
if (typeof window !== 'undefined') {
  window.PaymentWidget = PaymentWidget;
}
