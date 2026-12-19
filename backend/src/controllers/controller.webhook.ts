import Stripe from "stripe";
import { Request, Response } from "express";

export const handleStripeWebhook = async (req: Request, res: Response) => {
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!stripeSecret || !webhookSecret) {
    res.status(503).json({
      success: false,
      message: "Stripe webhook is not configured on this deployment",
    });
    return;
  }

  const signature = req.headers["stripe-signature"];
  if (typeof signature !== "string") {
    res.status(400).json({ success: false, message: "Missing Stripe signature" });
    return;
  }

  const stripe = new Stripe(stripeSecret, {
    apiVersion: "2025-08-27.basil",
  });

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.error(
      "Stripe webhook signature verification failed:",
      error instanceof Error ? error.message : "Unknown signature error"
    );
    res.status(400).send("Webhook signature verification failed");
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        console.log("Stripe checkout completed:", session.id);
        // TODO: Persist the subscription against the user/course in MongoDB.
        break;
      }
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        console.log("Stripe recurring invoice paid:", invoice.id);
        // TODO: Update persisted subscription status in MongoDB.
        break;
      }
      default:
        console.log(`Unhandled Stripe event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error(
      "Error handling Stripe webhook:",
      error instanceof Error ? error.message : "Unknown handler error"
    );
    res.status(500).send("Webhook handler failed");
  }
};
