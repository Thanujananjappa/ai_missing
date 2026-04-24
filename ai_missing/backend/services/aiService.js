const axios = require('axios');

const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:5000';
const TIMEOUT_EMBED = 30000;   // 30s for embedding generation
const TIMEOUT_MATCH = 30000;   // 30s for face matching
const TIMEOUT_HEALTH = 3000;   // 3s for health check

// Check if Python AI service is running
const checkAIHealth = async () => {
  try {
    const res = await axios.get(`${AI_URL}/health`, { timeout: TIMEOUT_HEALTH });
    return res.data.status === 'healthy';
  } catch {
    return false;
  }
};

// Generate face embedding from photo URL or base64
const generateEmbedding = async (imageData) => {
  const payload = imageData.startsWith('http') ? { url: imageData } : { image: imageData };
  const res = await axios.post(`${AI_URL}/generate-embedding`, payload, { timeout: TIMEOUT_EMBED });
  if (!res.data.success) throw new Error(res.data.error || 'Embedding generation failed');
  return res.data.embedding;
};

// Compare two embeddings
const compareFaces = async (embedding1, embedding2) => {
  const res = await axios.post(`${AI_URL}/compare-faces`, { embedding1, embedding2 }, { timeout: 10000 });
  if (!res.data.success) throw new Error(res.data.error || 'Comparison failed');
  return { similarity: res.data.similarity, match: res.data.match };
};

// Match person embedding against a camera snapshot URL — PRODUCTION CORE FUNCTION
const matchFaceFromUrl = async (frameUrl, personEmbedding, threshold = 0.75) => {
  const res = await axios.post(`${AI_URL}/match`, {
    frameUrl,
    embedding: personEmbedding,
    threshold,
  }, { timeout: TIMEOUT_MATCH });

  if (res.data.error) throw new Error(res.data.error);
  return {
    found: res.data.match,
    confidence: res.data.confidence,
    similarity: res.data.similarity,
    facesChecked: res.data.faces_checked,
  };
};

// Process a frame URL and get all face embeddings (for batch processing)
const processFrame = async (frameUrl) => {
  const res = await axios.post(`${AI_URL}/process-frame`, { url: frameUrl }, { timeout: TIMEOUT_MATCH });
  return res.data;
};

module.exports = { checkAIHealth, generateEmbedding, compareFaces, matchFaceFromUrl, processFrame };
