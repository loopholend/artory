const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const mongoose = require('mongoose');

const MONGO_URI = process.env.TARGET_MONGO_URI || process.env.LOCAL_MONGO_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/artory';
const SEED_DATA_PATH = path.join(__dirname, '../seed_data.json');
const PALETTE_DATA_PATH = path.join(__dirname, 'palette_data.json');

// List of all 24 Artory models
const MODEL_NAMES = [
  'Admin',
  'Application',
  'ArtHistory',
  'ArtRequest',
  'Artwork',
  'Chat',
  'Comic',
  'Comment',
  'Community',
  'CommunityMessage',
  'Competition',
  'Group',
  'GroupMessage',
  'Mentor',
  'Message',
  'Notification',
  'Order',
  'Product',
  'Report',
  'Review',
  'User',
  'UserInterest',
  'VerificationRequest',
  'VideoTutorial'
];

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/;
const OBJECT_ID_FIELD_NAMES = new Set([
  '_id', 'user', 'userId', 'artist', 'creator', 'author', 'buyer', 'recipient',
  'sender', 'receiver', 'reviewer', 'applicant', 'reviewedBy', 'organizer',
  'reporter', 'request', 'application', 'acceptedArtist', 'acceptedApplication',
  'requester', 'community', 'group', 'artwork', 'product', 'parentComment',
  'messageId', 'targetId'
]);

function reviveBsonTypes(value, key = null) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && value.$oid && typeof value.$oid === 'string') {
    return new mongoose.Types.ObjectId(value.$oid);
  }
  if (typeof value === 'object' && value.$date) {
    return new Date(value.$date);
  }
  if (Array.isArray(value)) {
    return value.map(item => reviveBsonTypes(item, key));
  }
  if (typeof value === 'object') {
    const revivedObj = {};
    for (const [k, v] of Object.entries(value)) {
      revivedObj[k] = reviveBsonTypes(v, k);
    }
    return revivedObj;
  }
  if (typeof value === 'string') {
    if ((key && OBJECT_ID_FIELD_NAMES.has(key)) && OBJECT_ID_REGEX.test(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    if (key === '_id' && OBJECT_ID_REGEX.test(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    if (ISO_DATE_REGEX.test(value)) {
      return new Date(value);
    }
  }
  return value;
}

async function seedCompleteDatabase() {
  console.log('====================================================');
  console.log('🎨 Artory Database Initialization & Palette Seeder');
  console.log('====================================================');
  console.log(`Connecting to: ${MONGO_URI}`);

  try {
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('✅ Connected to MongoDB successfully.\n');

    const db = mongoose.connection.db;

    // Load models
    const models = {};
    for (const modelName of MODEL_NAMES) {
      models[modelName] = require(`../models/${modelName}`);
    }

    // 1. Ensure all 24 collections explicitly exist in MongoDB
    console.log('📁 Creating and verifying all 24 collections in database...');
    const existingCollections = await db.listCollections().toArray();
    const existingNames = new Set(existingCollections.map(c => c.name));

    for (const [name, model] of Object.entries(models)) {
      const collName = model.collection.name;
      if (!existingNames.has(collName)) {
        await db.createCollection(collName);
        console.log(`  ➕ Created collection: ${collName}`);
      } else {
        console.log(`  ✓ Collection exists: ${collName}`);
      }
    }

    // Clean existing records in users and mentors to guarantee exact counts
    console.log('\n🧹 Clearing users and mentors for fresh population...');
    await db.collection('users').deleteMany({});
    await db.collection('mentors').deleteMany({});

    // 2. Restore other collections from seed_data.json
    if (fs.existsSync(SEED_DATA_PATH)) {
      console.log(`\n🌱 Seeding auxiliary collections from ${SEED_DATA_PATH}...`);
      const seedRaw = JSON.parse(fs.readFileSync(SEED_DATA_PATH, 'utf-8'));
      const collectionsData = seedRaw.collections || seedRaw;

      for (const [collName, docs] of Object.entries(collectionsData)) {
        // Skip users and mentors as they come from PainterPalette.csv
        if (collName === 'users' || collName === 'mentors') continue;
        if (!Array.isArray(docs) || docs.length === 0) continue;

        const coll = db.collection(collName);
        await coll.deleteMany({});
        const revived = docs.map(doc => reviveBsonTypes(doc));
        if (revived.length > 0) {
          const res = await coll.insertMany(revived, { ordered: false });
          console.log(`  ✅ Collection '${collName}': restored ${res.insertedCount} documents`);
        }
      }
    }

    // 3. Import Users and Mentors from palette_data.json
    console.log(`\n🎨 Loading Kaggle dataset split from ${PALETTE_DATA_PATH}...`);
    const paletteData = JSON.parse(fs.readFileSync(PALETTE_DATA_PATH, 'utf-8'));
    const rawUsers = paletteData.users || [];
    const rawMentors = paletteData.mentors || [];

    console.log(`  - Users to insert (90%): ${rawUsers.length}`);
    console.log(`  - Mentors to insert (10%): ${rawMentors.length}`);

    // Insert Users in batches
    console.log('\n👥 Inserting 9,325 Users...');
    const userDocs = rawUsers.map(u => {
      const doc = reviveBsonTypes(u);
      doc.createdAt = new Date();
      doc.updatedAt = new Date();
      return doc;
    });

    const BATCH_SIZE = 1000;
    let totalUsersInserted = 0;
    for (let i = 0; i < userDocs.length; i += BATCH_SIZE) {
      const batch = userDocs.slice(i, i + BATCH_SIZE);
      const res = await db.collection('users').insertMany(batch, { ordered: false });
      totalUsersInserted += res.insertedCount;
      process.stdout.write(`  Inserted ${totalUsersInserted}/${userDocs.length} users...\r`);
    }
    console.log(`\n  ✅ Successfully inserted ${totalUsersInserted} users into 'users' collection.`);

    // Insert Mentors in batches
    console.log('\n🧑‍🏫 Inserting 1,036 Mentors...');
    const mentorDocs = rawMentors.map(m => {
      const doc = reviveBsonTypes(m);
      doc.createdAt = new Date();
      doc.updatedAt = new Date();
      return doc;
    });

    let totalMentorsInserted = 0;
    for (let i = 0; i < mentorDocs.length; i += BATCH_SIZE) {
      const batch = mentorDocs.slice(i, i + BATCH_SIZE);
      const res = await db.collection('mentors').insertMany(batch, { ordered: false });
      totalMentorsInserted += res.insertedCount;
      process.stdout.write(`  Inserted ${totalMentorsInserted}/${mentorDocs.length} mentors...\r`);
    }
    console.log(`\n  ✅ Successfully inserted ${totalMentorsInserted} mentors into 'mentors' collection.`);

    // 4. Build all Mongoose indexes across all models
    console.log('\n⚡ Building Mongoose indexes across all 24 models...');
    for (const [name, model] of Object.entries(models)) {
      try {
        await model.createIndexes();
        console.log(`  ✓ Indexes built for ${name} (${model.collection.name})`);
      } catch (idxErr) {
        console.warn(`  ⚠️ Notice for ${name} indexes: ${idxErr.message}`);
      }
    }

    // 5. Verification Summary for MongoDB Compass
    console.log('\n====================================================');
    console.log('📊 DATABASE VERIFICATION SUMMARY');
    console.log('====================================================');
    const allCollections = await db.listCollections().toArray();
    let totalDbDocs = 0;

    for (const collInfo of allCollections.sort((a, b) => a.name.localeCompare(b.name))) {
      const count = await db.collection(collInfo.name).countDocuments();
      totalDbDocs += count;
      console.log(`  • ${collInfo.name.padEnd(25)} : ${count.toLocaleString()} documents`);
    }

    const finalUserCount = await db.collection('users').countDocuments();
    const finalMentorCount = await db.collection('mentors').countDocuments();
    const combinedCount = finalUserCount + finalMentorCount;

    console.log('----------------------------------------------------');
    console.log(`  Users (90%)              : ${finalUserCount.toLocaleString()}`);
    console.log(`  Mentors (10%)            : ${finalMentorCount.toLocaleString()}`);
    console.log(`  Total Users + Mentors    : ${combinedCount.toLocaleString()}`);
    console.log(`  Total Dataset CSV Rows   : 10,361`);
    console.log(`  Match Status             : ${combinedCount === 10361 ? '✅ PERFECT MATCH (10,361)' : '❌ MISMATCH'}`);
    console.log('====================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('\n❌ Initialization failed:', err);
    process.exit(1);
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

seedCompleteDatabase();
