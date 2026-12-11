import Stripe from "npm:stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const iso = (unix?: number | null) => unix ? new Date(unix * 1000).toISOString() : null;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST uniquement." }, 405);
  try {
    const secret = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if (!secret || !webhookSecret) return json({ error: "Stripe webhook non configuré." }, 500);

    const stripe = new Stripe(secret, { apiVersion: "2025-08-27.basil" });
    const signature = req.headers.get("stripe-signature");
    if (!signature) return json({ error: "Signature Stripe manquante." }, 400);
    const rawBody = await req.text();
    const event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: existing, error: existingError } = await admin
      .from("stripe_webhook_events")
      .select("event_id")
      .eq("event_id", event.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) return json({ received: true, duplicate: true });

    const object = event.data.object as any;
    let portefeuilleId = object?.metadata?.portefeuille_id || null;
    if (!portefeuilleId && object?.customer) {
      const { data, error } = await admin
        .from("cabinet_subscriptions")
        .select("portefeuille_id")
        .eq("stripe_customer_id", String(object.customer))
        .maybeSingle();
      if (error) throw error;
      portefeuilleId = data?.portefeuille_id || null;
    }

    let ignored = false;
    if (!portefeuilleId) {
      ignored = true;
    } else if (event.type === "checkout.session.completed") {
      const { error } = await admin.from("cabinet_subscriptions").upsert({
        portefeuille_id: portefeuilleId,
        stripe_customer_id: object.customer,
        stripe_subscription_id: typeof object.subscription === "string" ? object.subscription : null,
        last_checkout_session_id: object.id,
        status: "active",
        last_event_id: event.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "portefeuille_id" });
      if (error) throw error;
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      const item = object.items?.data?.[0];
      const { error } = await admin.from("cabinet_subscriptions").upsert({
        portefeuille_id: portefeuilleId,
        stripe_customer_id: object.customer,
        stripe_subscription_id: object.id,
        stripe_price_id: item?.price?.id || null,
        status: event.type === "customer.subscription.deleted" ? "canceled" : object.status,
        current_period_start: iso(object.current_period_start),
        current_period_end: iso(object.current_period_end),
        cancel_at_period_end: Boolean(object.cancel_at_period_end),
        last_event_id: event.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "portefeuille_id" });
      if (error) throw error;
    } else if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      const { error } = await admin.from("cabinet_subscriptions").update({
        last_invoice_id: object.id,
        status: event.type === "invoice.paid" ? "active" : "past_due",
        last_event_id: event.id,
        updated_at: new Date().toISOString(),
      }).eq("portefeuille_id", portefeuilleId);
      if (error) throw error;
    } else {
      ignored = true;
    }

    // L'événement n'est marqué comme traité qu'après le succès du traitement métier.
    const { error: insertError } = await admin.from("stripe_webhook_events").insert({
      event_id: event.id,
      event_type: event.type,
    });
    if (insertError) {
      if (insertError.code === "23505") return json({ received: true, duplicate: true });
      throw insertError;
    }

    return json({ received: true, ignored });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Webhook Stripe invalide." }, 400);
  }
});
