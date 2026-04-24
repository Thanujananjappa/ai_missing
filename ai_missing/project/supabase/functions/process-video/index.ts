import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ProcessVideoRequest {
  videoId: string;
}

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

    const { videoId }: ProcessVideoRequest = await req.json();

    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .single();

    if (videoError) throw videoError;

    await supabase
      .from('videos')
      .update({ processing_status: 'processing' })
      .eq('id', videoId);

    const simulatedFrames = Math.floor(Math.random() * 50) + 10;
    const simulatedMatches = Math.floor(Math.random() * 5);

    const { data: missingPersons } = await supabase
      .from('missing_persons')
      .select('*')
      .eq('status', 'active')
      .limit(10);

    if (simulatedMatches > 0 && missingPersons && missingPersons.length > 0) {
      for (let i = 0; i < Math.min(simulatedMatches, missingPersons.length); i++) {
        const person = missingPersons[i];
        const confidence = 0.75 + Math.random() * 0.25;

        await supabase.from('alerts').insert({
          missing_person_id: person.id,
          video_id: videoId,
          confidence_score: confidence,
          location: video.location,
          frame_url: person.image_urls?.[0] || null,
        });
      }
    }

    await supabase
      .from('videos')
      .update({
        processing_status: 'completed',
        processed: true,
        frames_extracted: simulatedFrames,
        matches_found: simulatedMatches,
        processed_at: new Date().toISOString(),
      })
      .eq('id', videoId);

    return new Response(
      JSON.stringify({
        success: true,
        framesExtracted: simulatedFrames,
        matchesFound: simulatedMatches,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error processing video:', error);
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
