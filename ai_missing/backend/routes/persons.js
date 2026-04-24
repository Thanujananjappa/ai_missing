const express = require('express');
const router = express.Router();
const MissingPerson = require('../models/MissingPerson');
const SearchCase = require('../models/SearchCase');
const auth = require('../middleware/auth');
const { generateEmbedding } = require('../services/aiService');

// GET /api/persons - list all with filters
router.get('/', auth, async (req, res) => {
  try {
    const { status, category, gender, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (gender) filter.gender = gender;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { caseNumber: { $regex: search, $options: 'i' } },
    ];

    const persons = await MissingPerson.find(filter)
      .populate('reportedBy', 'name badgeNumber station')
      .sort({ createdAt: -1 });

    res.json(persons);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔍 DEBUG: List all persons with their search case status
router.get('/debug/all-with-search-status', async (req, res) => {
  try {
    const persons = await MissingPerson.find().select('_id name status caseNumber');
    const result = [];
    
    for (const person of persons) {
      const sc = await SearchCase.findOne({ missingPersonId: person._id });
      result.push({
        personId: person._id,
        name: person.name,
        caseNumber: person.caseNumber,
        personStatus: person.status,
        searchCaseExists: !!sc,
        searchStatus: sc?.status || 'none',
      });
    }
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔧 AUTO-FIX: Create missing SearchCases for all active persons
router.get('/debug/auto-create-search-cases', async (req, res) => {
  try {
    const activePersons = await MissingPerson.find({ status: 'active' });
    const created = [];
    const existing = [];
    
    for (const person of activePersons) {
      const sc = await SearchCase.findOne({ missingPersonId: person._id });
      
      if (!sc) {
        // Create new SearchCase
        const newSC = await SearchCase.create({
          missingPersonId: person._id,
          status: 'searching',
          startedAt: new Date(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          searchRadius: 5000,
          centerPoint: { lat: 13.0827, lng: 80.2707, address: 'Default Location' },
          triggeredCameras: [],
          startedBy: null, // No auth in debug endpoint
        });
        console.log(`✅ AUTO-CREATED SearchCase for ${person.name}: ${newSC._id}`);
        created.push({ personName: person.name, scId: newSC._id });
      } else {
        existing.push({ personName: person.name, scId: sc._id });
      }
    }
    
    res.json({
      total: activePersons.length,
      created: created.length,
      existing: existing.length,
      createdList: created,
      existingList: existing,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/persons/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const person = await MissingPerson.findById(req.params.id)
      .populate('reportedBy', 'name badgeNumber station');
    if (!person) return res.status(404).json({ error: 'Not found' });
    res.json(person);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/persons - register missing person
router.post('/', auth, async (req, res) => {
  try {
    const axios = require('axios');
    const data = { ...req.body, reportedBy: req.user._id };

    // Generate face embedding if photo provided
    let embedding = [];
    let clothingInfo = null;
    
    if (data.photoUrl) {
      try { 
        embedding = await generateEmbedding(data.photoUrl); 
        
        // ✨ NEW: Also extract clothing color from photo
        try {
          const AI_URL = process.env.AI_SERVICE_URL || 'http://localhost:5000';
          const clothingPayload = data.photoUrl.startsWith('http') 
            ? { url: data.photoUrl }
            : { image: data.photoUrl };
          
          const clothingRes = await axios.post(
            `${AI_URL}/extract-clothing`,
            clothingPayload,
            { timeout: 10000 }
          );
          
          if (clothingRes.data.success && clothingRes.data.clothing) {
            const clothing = clothingRes.data.clothing;
            clothingInfo = {
              upperColor: {
                hex: clothing.upper_color.hex,
                rgb: clothing.upper_color.rgb,
                name: clothing.upper_color.name
              },
              confidence: clothing.confidence
            };
            console.log(`✅ Clothing extracted for ${data.name}: ${clothing.upper_color.name}`);
          }
        } catch (err) {
          console.warn('⚠️  Clothing extraction skipped:', err.message);
        }
      } catch { 
        embedding = []; 
      }
    }

    const person = await MissingPerson.create({ 
      ...data, 
      embedding,
      status: 'active',
      expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ...(clothingInfo && { clothingInfo })
    });

    // ✨ NEW: Auto-create active search case so webcam immediately starts detecting
    try {
      const sc = await SearchCase.findOneAndUpdate(
        { missingPersonId: person._id },
        {
          status: 'searching',
          startedAt: new Date(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          searchRadius: 5000,
          centerPoint: { lat: 13.0827, lng: 80.2707, address: 'Default Location' },
          triggeredCameras: [],
          startedBy: req.user._id,
        },
        { upsert: true, new: true }
      );
      console.log(`✅ SearchCase created/updated: ${sc._id}`);
    } catch (scErr) {
      console.error(`❌ SearchCase creation failed:`, scErr.message);
    }

    console.log(`✅ Registered person: ${person.name}`);
    console.log(`✅ Embedding dimension: ${embedding.length}`);
    console.log(`✅ Auto-activated search case`);

    await person.populate('reportedBy', 'name badgeNumber station');
    res.status(201).json({ 
      ...person.toObject(),
      message: '✅ Person registered! Webcam search automatically activated.'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/persons/:id - update
router.put('/:id', auth, async (req, res) => {
  try {
    const person = await MissingPerson.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('reportedBy', 'name badgeNumber station');
    if (!person) return res.status(404).json({ error: 'Not found' });
    res.json(person);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/persons/:id/activate - re-activate expired case
router.post('/:id/activate', auth, async (req, res) => {
  try {
    const days = req.body.days || 7;
    const person = await MissingPerson.findByIdAndUpdate(req.params.id, {
      status: 'active',
      expiryDate: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    }, { new: true });
    if (!person) return res.status(404).json({ error: 'Not found' });
    res.json(person);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/persons/:id/found - mark as found
router.post('/:id/found', auth, async (req, res) => {
  try {
    const person = await MissingPerson.findByIdAndUpdate(req.params.id, {
      status: 'found', foundAt: new Date(),
    }, { new: true });
    await SearchCase.findOneAndUpdate({ missingPersonId: req.params.id }, { status: 'completed' });
    res.json(person);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/persons/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await MissingPerson.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔧 ADMIN: POST /api/persons/generate-all-embeddings - Batch generate embeddings for all missing persons
router.post('/generate/all-embeddings', auth, async (req, res) => {
  try {
    console.log('🚀 Starting batch embedding generation...');
    
    const persons = await MissingPerson.find();
    const results = {
      total: persons.length,
      generated: 0,
      failed: 0,
      skipped: 0,
      details: []
    };

    for (const person of persons) {
      try {
        // Skip if already has embedding and it's valid
        if (person.embedding && person.embedding.length === 512) {
          console.log(`⏭️  Skipping ${person.name} - already has valid embedding`);
          results.skipped++;
          results.details.push({
            id: person._id,
            name: person.name,
            status: 'skipped',
            reason: 'Already has valid embedding'
          });
          continue;
        }

        // Skip if no photo
        if (!person.photoUrl) {
          console.log(`⏭️  Skipping ${person.name} - no photo`);
          results.skipped++;
          results.details.push({
            id: person._id,
            name: person.name,
            status: 'skipped',
            reason: 'No photo URL'
          });
          continue;
        }

        console.log(`📸 Generating embedding for: ${person.name}...`);
        const embedding = await generateEmbedding(person.photoUrl);

        if (!embedding || embedding.length !== 512) {
          throw new Error(`Invalid embedding: expected 512 dims, got ${embedding?.length || 0}`);
        }

        // Save embedding to database
        await MissingPerson.findByIdAndUpdate(person._id, { embedding });
        
        console.log(`✅ Generated embedding for ${person.name}`);
        results.generated++;
        results.details.push({
          id: person._id,
          name: person.name,
          status: 'success',
          embeddingDims: embedding.length
        });

      } catch (err) {
        console.error(`❌ Failed for ${person.name}:`, err.message);
        results.failed++;
        results.details.push({
          id: person._id,
          name: person.name,
          status: 'failed',
          error: err.message
        });
      }
    }

    console.log('🎉 Batch embedding generation complete:', results);
    res.json({
      message: 'Batch embedding generation complete',
      ...results
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 🔧 GET /api/persons/debug/embeddings-status - Check embedding status for all persons
router.get('/debug/embeddings-status', async (req, res) => {
  try {
    const persons = await MissingPerson.find().select('_id name photoUrl embedding caseNumber');
    
    const status = persons.map(p => ({
      id: p._id,
      name: p.name,
      caseNumber: p.caseNumber,
      hasPhoto: !!p.photoUrl,
      hasEmbedding: !!p.embedding && p.embedding.length > 0,
      embeddingDims: p.embedding ? p.embedding.length : 0,
      ready: !!p.photoUrl && p.embedding && p.embedding.length === 512
    }));

    const summary = {
      total: persons.length,
      withPhoto: status.filter(s => s.hasPhoto).length,
      withEmbedding: status.filter(s => s.hasEmbedding).length,
      readyToMatch: status.filter(s => s.ready).length,
      notReady: status.filter(s => !s.ready).length,
      details: status
    };

    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
