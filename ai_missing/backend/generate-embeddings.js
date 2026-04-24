#!/usr/bin/env node

require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');

const MissingPerson = require('./models/MissingPerson');
const { generateEmbedding } = require('./services/aiService');

const MONGODB_URL = process.env.MONGODB_URI || 'mongodb://localhost:27017/ai_missing';
const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:5000';

async function main() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URL);
    console.log('✅ Connected to MongoDB\n');

    console.log(`🤖 Checking AI Service at ${AI_URL}...`);
    try {
      const health = await axios.get(`${AI_URL}/health`, { timeout: 5000 });
      if (health.data.status === 'healthy') {
        console.log('✅ AI Service is running\n');
      } else {
        throw new Error('AI Service not healthy');
      }
    } catch (err) {
      console.error('❌ AI Service is not running');
      console.error(`   Make sure it's running: python project/ai-service/app.py`);
      process.exit(1);
    }

    console.log('📂 Loading missing persons...');
    const persons = await MissingPerson.find();
    console.log(`   Found: ${persons.length} persons\n`);

    const results = {
      total: persons.length,
      generated: 0,
      failed: 0,
      skipped: 0,
      details: []
    };

    for (let i = 0; i < persons.length; i++) {
      const person = persons[i];
      const progress = `[${i + 1}/${persons.length}]`;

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

      try {
        console.log(`📸 ${progress} Generating embedding for: ${person.name}...`);
        const embedding = await generateEmbedding(person.photoUrl);

        if (!embedding || embedding.length !== 512) {
          throw new Error(`Invalid embedding: expected 512 dims, got ${embedding?.length || 0}`);
        }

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

      await new Promise(r => setTimeout(r, 500));
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total:     ${results.total}`);
    console.log(`Generated: ${results.generated} ✅`);
    console.log(`Failed:    ${results.failed} ❌`);
    console.log(`Skipped:   ${results.skipped} ⏭️ `);
    console.log('='.repeat(60));

    if (results.details.length > 0) {
      console.log('\nDetails:');
      results.details.forEach(d => {
        const status = d.status === 'success' ? '✅' : d.status === 'failed' ? '❌' : '⏭️ ';
        console.log(`  ${status} ${d.name}`);
        if (d.error) console.log(`     Error: ${d.error}`);
        if (d.reason) console.log(`     Reason: ${d.reason}`);
      });
    }

    if (results.generated > 0) {
      console.log('\n🎉 Success! Embeddings generated:');
      console.log('  1. Go to: http://localhost:5173/');
      console.log('  2. Create a search case');
      console.log('  3. Open Phone Camera Scanner');
      console.log('  4. Click "Start Camera"');
      console.log('  5. Show your face');
      console.log('  6. Click "Scan Now"');
      console.log('  7. Look for GREEN BOX with person info! 🎯');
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

main();
