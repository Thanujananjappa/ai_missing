import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface MatchFacesRequest {
  embeddings: number[];
  threshold?: number;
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

    const { embeddings, threshold = 0.75 }: MatchFacesRequest = await req.json();

    const { data: missingPersons, error } = await supabase
      .from('missing_persons')
      .select('*')
      .eq('status', 'active');

    if (error) throw error;

    const matches = [];

    for (const person of missingPersons || []) {
      if (person.face_embeddings && Array.isArray(person.face_embeddings)) {
        for (const storedEmbedding of person.face_embeddings) {
          const similarity = cosineSimilarity(embeddings, storedEmbedding);

          if (similarity >= threshold) {
            matches.push({
              person,
              similarity,
              confidence: similarity,
            });
          }
        }
      }
    }

    matches.sort((a, b) => b.similarity - a.similarity);

    return new Response(
      JSON.stringify({
        success: true,
        matches: matches.slice(0, 10),
        totalMatches: matches.length,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error matching faces:', error);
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

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;

  return dotProduct / denominator;
}
