const Stripe = require('stripe');

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

const PLAN_PRICE_ENV_KEYS = {
  starter: 'STRIPE_PRICE_STARTER',
  essential: 'STRIPE_PRICE_ESSENTIAL',
  premium: 'STRIPE_PRICE_PREMIUM',
};

function getPlanPriceId(plan) {
  return process.env[PLAN_PRICE_ENV_KEYS[plan]];
}

function getBaseUrl(req) {
  return process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
}

async function createCheckoutSession({ req, signup, customerEmail }) {
  if (!stripe) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }

  const priceId = getPlanPriceId(signup.plan);
  if (!priceId) {
    throw new Error(`Stripe price ID is not configured for plan: ${signup.plan}`);
  }

  const baseUrl = getBaseUrl(req);

  return stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customerEmail,
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: `${baseUrl}/?checkout=success&signup_id=${signup.id}`,
    cancel_url: `${baseUrl}/?checkout=cancelled&signup_id=${signup.id}`,
    metadata: {
      signup_id: String(signup.id),
      plan: signup.plan,
    },
  });
}

module.exports = {
  createCheckoutSession,
};
