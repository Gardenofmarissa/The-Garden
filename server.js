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

app.post('/api/subscribe', async (req, res) => {
  const { firstName, lastName, email, paymentMethodId } = req.body;

  try {
    const customer = await stripe.customers.create({
      name: `${firstName} ${lastName}`,
      email,
      payment_method: paymentMethodId,
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{ price_data: {
        currency: 'usd',
        product_data: { name: 'The Garden — Monthly Membership' },
        unit_amount: 1200,
        recurring: { interval: 'month' },
      }}],
      trial_period_da
