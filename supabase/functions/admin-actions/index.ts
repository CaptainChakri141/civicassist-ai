import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization') ?? '';

    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('id, role, full_name, is_suspended')
      .eq('id', userData.user.id)
      .single();

    if (!profile || profile.is_suspended || !['reviewer', 'administrator'].includes(profile.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden: reviewer or administrator role required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { action, item, itemId, verificationStatus, feedbackId, feedbackStatus } = body ?? {};

    if (action === 'upsert_knowledge_item' && item) {
      const { data: upserted, error } = await adminClient
        .from('knowledge_items')
        .upsert(item)
        .select('id')
        .single();

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      await adminClient.from('audit_logs').insert({
        actor_id: profile.id,
        actor_role: profile.role,
        action: 'KNOWLEDGE_ITEM_UPSERTED',
        entity_type: 'knowledge_items',
        entity_id: upserted.id,
        metadata: { slug: item.slug, verification_status: item.verification_status },
      });

      return new Response(JSON.stringify({ ok: true, id: upserted.id }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'verify_knowledge_item' && itemId) {
      await adminClient
        .from('knowledge_items')
        .update({
          verification_status: verificationStatus ?? 'verified',
          last_verified_at: new Date().toISOString(),
        })
        .eq('id', itemId);

      await adminClient.from('audit_logs').insert({
        actor_id: profile.id,
        actor_role: profile.role,
        action: 'KNOWLEDGE_ITEM_VERIFIED',
        entity_type: 'knowledge_items',
        entity_id: itemId,
        metadata: { verification_status: verificationStatus ?? 'verified' },
      });

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'update_feedback_status' && feedbackId) {
      await adminClient
        .from('citizen_feedback')
        .update({ status: feedbackStatus ?? 'reviewed' })
        .eq('id', feedbackId);

      await adminClient.from('audit_logs').insert({
        actor_id: profile.id,
        actor_role: profile.role,
        action: 'FEEDBACK_STATUS_UPDATED',
        entity_type: 'citizen_feedback',
        entity_id: feedbackId,
        metadata: { status: feedbackStatus ?? 'reviewed' },
      });

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Admin action failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
