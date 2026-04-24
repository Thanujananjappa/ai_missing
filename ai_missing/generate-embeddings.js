#!/usr/bin/env node

/**
 * 🔧 Generate Embeddings for All Missing Persons
 * 
 * Usage:
 *   node generate-embeddings.js
 * 
 * This script will:
 * 1. Connect to MongoDB
 * 2. Load all missing persons
 * 3. For each person without an embedding, generate one from their photo
 * 4. Save embeddings back to database
 */

require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');
const axios = require('axios');

const MissingPerson = require('./backend/models/MissingPerson');
const { generateEmbedding } = require('./backend/services/aiService');

const MONGODB_URL = process.env.MONGODB_URL || 'mongodb://localhost:27017/ai-missing';
const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:5000';

async function main() {
  try {
    // Connect to MongoDB
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URL);
    console.log('✅ Connected to MongoDB');

    // Check AI Service
    console.log(`\n🤖 Checking AI Service at ${AI_URL}...`);
    try {
      const health = await axios.get(`${AI_URL}/health`, { timeout: 5000 });
      if (health.data.status === 'healthy') {
        console.log('✅ AI Service is running');
      } else {
        throw new Error('AI Service not healthy');
      }
    } catch (err) {
      console.error('❌ AI Service is not running');
      console.error(`   Make sure it\'s running: python project/ai-service/app.py`);
      process.exit(1);
    }

    // Load all persons
    console.log('\n📂 Loading missing persons...');
    const persons = await MissingPerson.find();
    console.log(`   Found: ${persons.length} persons\n`);

    const results = {
      total: persons.length,
      generated: 0,
      failed: 0,
      skipped: 0,
      details: []
    };

    // Process each person
    for (let i = 0; i < persons.length; i++) {
      const person = persons[i];
      const progress = `[${i + 1}/${persons.length}]`;

      // Check if already has valid embedding
      if (person.embedding && person.embedding.length === 512) {
        console.log(`⏭️  ${progress} ${person.name} - Already has embedding`);
        results.skipped++;
        results.details.push({
          name: person.name,
          status: 'skipped',
          reason: 'Already has valid embedding'
        });
        continue;
      }

      // Check if has photo
      if (!person.photoUrl) {
        console.log(`⏭️  ${progress} ${person.name} - No photo URL`);
        results.skipped++;
        results.details.push({
          name: person.name,
          status: 'skipped',
          reason: 'No photo URL'
        });
        continue;
      }

      // Generate embedding
      try {
        console.log(`📸 ${progress} Generating embedding for: ${person.name}...`);
        const embedding = await generateEmbedding(person.photoUrl);

        // Validate
        if (!embedding || embedding.length !== 512) {
          throw new Error(`Invalid embedding: expected 512 dims, got ${embedding?.length || 0}`);
        }

        // Save to database
        await MissingPerson.findByIdAndUpdate(person._id, { embedding });

        console.log(`✅ ${progress} ${person.name} - Embedding generated (512-dim)`);
        results.generated++;
        results.details.push({
          name: person.name,
          status: 'success',
          embeddingDims: 512
        });

      } catch (err) {
        console.error(`❌ ${progress} ${person.name} - Failed: ${err.message}`);
        results.failed++;
        results.details.push({
          name: person.name,
          status: 'failed',
          error: err.message
        });
      }

      // Small delay between requests
      await new Promise(r => setTimeout(r, 500));
    }

    // Print summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total:     ${results.total}`);
    console.log(`Generated: ${results.generated} ✅`);
    console.log(`Failed:    ${results.failed} ❌`);
    console.log(`Skipped:   ${results.skipped} ⏭️ `);
    console.log('='.repeat(60));

    // Details
    if (results.details.length > 0) {
      console.log('\nDetails:');
      results.details.forEach(d => {
        const status = d.status === 'success' ? '✅' : d.status === 'failed' ? '❌' : '⏭️ ';
        console.log(`  ${status} ${d.name}`);
        if (d.error) console.log(`     Error: ${d.error}`);
        if (d.reason) console.log(`     Reason: ${d.reason}`);
      });
    }

    // Next steps
    if (results.generated > 0) {
      console.log('\n🎉 Success! Embeddings generated:');
      console.log('  1. Go to: http://localhost:5173/');
      console.log('  2. Create a search case');
      console.log('  3. Open Phone Camera Scanner');
      console.log('  4. Click "Start Camera"');
      console.log('  5. Click "Scan Now"');
      console.log('  6. Look for GREEN BOX with person info! 🎯');
    }

    if (results.failed > 0) {
      console.log('\n⚠️  Some embeddings failed:');
      console.log('  - Check photo URLs are accessible');
      console.log('  - Make sure photos have clear faces');
      console.log('  - Check AI Service logs for details');
    }

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

// Run
main();
