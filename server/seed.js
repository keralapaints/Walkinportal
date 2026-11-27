/**
 * npm run seed        -> creates admin + default "How did they come" sources (safe to re-run)
 * npm run seed:demo   -> also creates 6 demo outlets, outlet logins and ~90 days of sample walk-ins
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Outlet = require('./models/Outlet');
const Source = require('./models/Source');
const WalkIn = require('./models/WalkIn');

const DEFAULT_SOURCES = [
  { name: 'CRE (Telecalling)', category: 'Telecalling', color: '#f59e0b', requiresDetail: true, detailLabel: 'CRE Name', sortOrder: 1 },
  { name: 'Website', category: 'Digital', color: '#38bdf8', sortOrder: 2 },
  { name: 'Instagram Ad', category: 'Digital', color: '#ec4899', sortOrder: 3 },
  { name: 'Facebook Ad', category: 'Digital', color: '#6366f1', sortOrder: 4 },
  { name: 'Google Search / Maps', category: 'Digital', color: '#22c55e', sortOrder: 5 },
  { name: 'WhatsApp', category: 'Digital', color: '#10b981', sortOrder: 6 },
  { name: 'YouTube', category: 'Digital', color: '#ef4444', sortOrder: 7 },
  { name: 'Referral (Friend / Family)', category: 'Referral', color: '#a855f7', requiresDetail: true, detailLabel: 'Referred by', sortOrder: 8 },
  { name: 'Painter / Contractor', category: 'Referral', color: '#14b8a6', requiresDetail: true, detailLabel: 'Painter name', sortOrder: 9 },
  { name: 'Hoarding / Banner', category: 'Offline', color: '#eab308', sortOrder: 10 },
  { name: 'Newspaper / TV', category: 'Offline', color: '#fb923c', sortOrder: 11 },
  { name: 'Walk-by (Saw the shop)', category: 'Offline', color: '#94a3b8', sortOrder: 12 },
  { name: 'Existing Customer', category: 'Other', color: '#84cc16', sortOrder: 13 },
  { name: 'Other', category: 'Other', color: '#64748b', requiresDetail: true, detailLabel: 'Specify', sortOrder: 14 },
];

const DEMO_OUTLETS = [
  { name: 'Kochi Factory Outlet', code: 'KOC', city: 'Kochi', district: 'Ernakulam' },
  { name: 'Thrissur Factory Outlet', code: 'TSR', city: 'Thrissur', district: 'Thrissur' },
  { name: 'Kozhikode Factory Outlet', code: 'KZD', city: 'Kozhikode', district: 'Kozhikode' },
  { name: 'Trivandrum Factory Outlet', code: 'TVM', city: 'Thiruvananthapuram', district: 'Thiruvananthapuram' },
  { name: 'Kottayam Factory Outlet', code: 'KTM', city: 'Kottayam', district: 'Kottayam' },
  { name: 'Palakkad Factory Outlet', code: 'PKD', city: 'Palakkad', district: 'Palakkad' },
];

const FIRST = ['Anil', 'Biju', 'Reshma', 'Sreejith', 'Divya', 'Arun', 'Lakshmi', 'Joseph', 'Fathima', 'Rahul', 'Anju', 'Manoj', 'Shibu', 'Neethu', 'Vishnu', 'Sajeev', 'Ammu', 'Rajesh', 'Jinto', 'Shahana'];
const LAST = ['Kumar', 'Nair', 'Menon', 'Thomas', 'Pillai', 'Varghese', 'K', 'P', 'Joseph', 'Mathew', 'Raj', 'Das'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const weighted = (items, weights) => {
  const t = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * t;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
};

async function run() {
  await connectDB();

  // Admin
  const email = (process.env.ADMIN_EMAIL || 'admin@company.com').toLowerCase();
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({ name: process.env.ADMIN_NAME || 'Super Admin', email, password: process.env.ADMIN_PASSWORD || 'Admin@123', role: 'admin' });
    console.log(`✔ Admin created: ${email} / ${process.env.ADMIN_PASSWORD || 'Admin@123'}`);
  } else console.log(`• Admin exists: ${email}`);

  // Sources
  for (const s of DEFAULT_SOURCES) {
    await Source.updateOne({ name: s.name }, { $setOnInsert: s }, { upsert: true });
  }
  console.log(`✔ ${DEFAULT_SOURCES.length} walk-in sources ready`);

  if (process.argv.includes('--demo')) {
    const outlets = [];
    for (const o of DEMO_OUTLETS) {
      outlets.push(await Outlet.findOneAndUpdate({ code: o.code }, { $setOnInsert: o }, { upsert: true, new: true }));
    }
    const staff = [];
    for (const o of outlets) {
      const em = `${o.code.toLowerCase()}@company.com`;
      let u = await User.findOne({ email: em });
      if (!u) u = await User.create({ name: `${o.city} Staff`, email: em, password: 'Outlet@123', role: 'outlet', outlet: o._id });
      staff.push(u);
    }
    console.log(`✔ ${outlets.length} outlets + logins (e.g. koc@company.com / Outlet@123)`);

    await WalkIn.deleteMany({ notes: '[demo]' });
    const sources = await Source.find();
    const srcWeights = sources.map((s) => ({ 'CRE (Telecalling)': 14, 'Instagram Ad': 16, Website: 8, 'Google Search / Maps': 12, 'Facebook Ad': 7, 'Walk-by (Saw the shop)': 10, 'Referral (Friend / Family)': 9, 'Painter / Contractor': 8 }[s.name] || 3));
    const outletWeights = [1.6, 1.2, 1.0, 1.3, 0.7, 0.5];
    const docs = [];
    const phones = [];
    for (let d = 0; d < 90; d += 1) {
      outlets.forEach((o, oi) => {
        const n = Math.round((Math.random() * 6 + 2) * outletWeights[oi] * (new Date(Date.now() - d * 864e5).getDay() === 0 ? 1.5 : 1));
        for (let i = 0; i < n; i += 1) {
          const src = weighted(sources, srcWeights);
          const visit = new Date(Date.now() - d * 864e5);
          visit.setHours(9 + Math.floor(Math.random() * 11), Math.floor(Math.random() * 60), 0, 0);
          const repeat = phones.length > 20 && Math.random() < 0.08;
          const phone = repeat ? rnd(phones) : `9${Math.floor(100000000 + Math.random() * 899999999)}`;
          phones.push(phone);
          const purchased = Math.random() < 0.55;
          const reviewed = Math.random() < (0.25 + oi * 0.06);
          docs.push({
            outlet: o._id,
            source: src._id,
            sourceDetail: src.requiresDetail ? rnd(['Anitha', 'Soumya', 'Ramesh', 'Jijo', 'Prakash']) : undefined,
            customerName: `${rnd(FIRST)} ${rnd(LAST)}`,
            phone,
            location: rnd(['Town', 'Near bus stand', 'Bypass', 'Market Road', 'Panchayat']),
            customerType: weighted(['Retail', 'Painter', 'Contractor', 'Dealer'], [70, 15, 10, 5]),
            purpose: weighted(WalkIn.PURPOSES, [45, 25, 10, 12, 3, 5]),
            visitDate: visit,
            purchased,
            billAmount: purchased ? Math.round(1500 + Math.random() * 25000) : 0,
            gmbReviewed: reviewed,
            gmbReviewedAt: reviewed ? visit : undefined,
            gmbRating: reviewed ? weighted([5, 4, 3], [75, 20, 5]) : undefined,
            isRepeat: repeat,
            createdBy: staff[oi]._id,
            notes: '[demo]',
          });
        }
      });
    }
    await WalkIn.insertMany(docs);
    console.log(`✔ ${docs.length} demo walk-ins inserted`);
  }

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
