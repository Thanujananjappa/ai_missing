import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const now = new Date().toISOString();

    const { data: expiredCases, error: fetchError } = await supabase
      .from('missing_persons')
      .select('id, name')
      .eq('status', 'active')
      .lt('expiry_date', now);

    if (fetchError) throw fetchError;

    if (expiredCases && expiredCases.length > 0) {
      const expiredIds = expiredCases.map(c => c.id);

      const { error: updateError } = await supabase
        .from('missing_persons')
        .update({ status: 'expired' })
        .in('id', expiredIds);

      if (updateError) throw updateError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        expiredCount: expiredCases?.length || 0,
        expiredCases: expiredCases || [],
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error expiring cases:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
