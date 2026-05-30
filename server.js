require('dotenv').config();
const express = require('express');
const cors = require('cors');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { Resend } = require('resend');

const app = express();
const resend = new Resend(process.env.RESEND_API_KEY);

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Create Stripe subscription
app.post('/api/subscribe', async (req, res) => {
  const { firstName, lastName, email, paymentMethodId } = req.body;

  try {
    // Create or retrieve customer
    const customer = await stripe.customers.create({
      name: `${firstName} ${lastName}`,
      email,
      payment_method: paymentMethodId,
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    // Create $12/month product + price if not exists, or use inline
    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{ price_data: {
        currency: 'usd',
        product_data: { name: 'The Garden — Monthly Membership' },
        unit_amount: 1200,
        recurring: { interval: 'month' },
      }}],
      trial_period_days: 7,
      payment_settings: {
        payment_method_types: ['card'],
        save_default_payment_method: 'on_subscription',
      },
      expand: ['latest_invoice.payment_intent'],
    });

    // Send welcome email to member
    await resend.emails.send({
      from: 'The Garden <onboarding@resend.dev>',
      to: email,
      subject: 'Welcome to The Garden 🌿',
      html: `
        <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; padding: 40px 20px; background: #1C2B1F; color: #F5F0E8;">
          <h1 style="font-size: 2rem; font-weight: 300; color: #C9A96E; margin-bottom: 8px;">Welcome home, ${firstName}.</h1>
          <p style="font-size: 1rem; line-height: 1.8; color: rgba(245,240,232,0.75); margin-bottom: 24px;">
            You just joined The Garden — a community of people pursuing the Holy Spirit, breaking cycles, and actually doing life together.
          </p>
          <p style="font-size: 0.95rem; line-height: 1.8; color: rgba(245,240,232,0.6); margin-bottom: 32px;">
            Your free trial has started. You won't be charged anything for 7 days. After that it's $12/month — cancel anytime.
          </p>
          <a href="${process.env.BAND_INVITE_LINK}" style="display: inline-block; background: #C9A96E; color: #1C2B1F; padding: 14px 32px; text-decoration: none; font-family: sans-serif; font-size: 0.85rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase;">
            Enter The Garden →
          </a>
          <p style="font-size: 0.8rem; color: rgba(245,240,232,0.3); margin-top: 32px; line-height: 1.6;">
            See you inside. — Marissa<br>
            <a href="https://gardenofmarissa.com" style="color: rgba(245,240,232,0.3);">gardenofmarissa.com</a>
          </p>
        </div>
      `,
    });

    // Send notification email to Marissa
    await resend.emails.send({
      from: 'The Garden <onboarding@resend.dev>',
      to: process.env.NOTIFICATION_EMAIL,
      subject: `🌿 New member: ${firstName} ${lastName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 20px;">
          <h2 style="color: #2D4A32;">New Garden member just joined</h2>
          <table style="width:100%; border-collapse:collapse; margin-top: 16px;">
            <tr><td style="padding:8px 0; color:#666; width:120px;">Name</td><td style="padding:8px 0; font-weight:600;">${firstName} ${lastName}</td></tr>
            <tr><td style="padding:8px 0; color:#666;">Email</td><td style="padding:8px 0;">${email}</td></tr>
            <tr><td style="padding:8px 0; color:#666;">Status</td><td style="padding:8px 0; color:#2D4A32; font-weight:600;">Free trial started</td></tr>
            <tr><td style="padding:8px 0; color:#666;">Billed</td><td style="padding:8px 0;">$12/month after 7 days</td></tr>
          </table>
        </div>
      `,
    });

    res.json({ success: true, subscriptionId: subscription.id });

  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Garden server running on port ${PORT}`));
