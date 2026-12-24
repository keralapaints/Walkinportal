const router = require('express').Router();
const WalkIn = require('../models/WalkIn');
const Outlet = require('../models/Outlet');
const Source = require('../models/Source');
const User = require('../models/User');
const { protect, scopedOutlet } = require('../middleware/auth');
const { buildWalkInMatch } = require('../utils/filters');
const { TZ, addDays } = require('../utils/dateRange');

router.use(protect, require('../middleware/auth').allowRoles('admin', 'outlet')); // BDMs can't see walk-in data

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const change = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 1000) / 10 : cur ? 100 : 0);

const sumFields = {
  walkins: { $sum: 1 },
  reviews: { $sum: { $cond: ['$gmbReviewed', 1, 0] } },
  purchases: { $sum: { $cond: ['$purchased', 1, 0] } },
  revenue: { $sum: { $ifNull: ['$billAmount', 0] } },
};

/**
 * GET /api/analytics/overview?range=7d|30d|...|custom&from=&to=&outlet=&source=
 * One call returns everything the dashboard needs.
 */
router.get('/overview', async (req, res) => {
  if (req.query.range === 'all') req.query.range = '90d'; // analytics always needs a bounded range
  const { match, range } = buildWalkInMatch(req);
  const tz = TZ();

  const [facet] = await WalkIn.aggregate([
    { $match: match },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              ...sumFields,
              repeat: { $sum: { $cond: ['$isRepeat', 1, 0] } },
              avgRating: { $avg: '$gmbRating' },
              phones: { $addToSet: '$phone' },
            },
          },
          { $project: { _id: 0, walkins: 1, reviews: 1, purchases: 1, revenue: 1, repeat: 1, avgRating: 1, uniqueCustomers: { $size: { $filter: { input: '$phones', cond: { $gt: ['$$this', ''] } } } } } },
        ],
        byOutlet: [{ $group: { _id: '$outlet', ...sumFields } }],
        bySource: [{ $group: { _id: '$source', ...sumFields } }],
        matrix: [{ $group: { _id: { o: '$outlet', s: '$source' }, walkins: { $sum: 1 }, reviews: sumFields.reviews } }],
        daily: [
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$visitDate', timezone: tz } }, ...sumFields } },
          { $sort: { _id: 1 } },
        ],
        byHour: [{ $group: { _id: { $hour: { date: '$visitDate', timezone: tz } }, walkins: { $sum: 1 } } }],
        byWeekday: [{ $group: { _id: { $dayOfWeek: { date: '$visitDate', timezone: tz } }, walkins: { $sum: 1 } } }],
        byPurpose: [{ $group: { _id: '$purpose', walkins: { $sum: 1 } } }, { $sort: { walkins: -1 } }],
        byCustomerType: [{ $group: { _id: '$customerType', walkins: { $sum: 1 } } }, { $sort: { walkins: -1 } }],
        byStaff: [{ $group: { _id: '$createdBy', entries: { $sum: 1 }, reviews: sumFields.reviews } }, { $sort: { entries: -1 } }, { $limit: 15 }],
      },
    },
  ]);

  // Previous period (same length) for % change
  const prevMatch = { ...match, visitDate: { $gte: range.prevFrom, $lte: range.prevTo } };
  const [prev] = await WalkIn.aggregate([{ $match: prevMatch }, { $group: { _id: null, ...sumFields } }]);

  // Look-up names
  const outletFilter = {};
  const forced = scopedOutlet(req);
  if (forced) outletFilter._id = forced;
  else if (match.outlet) outletFilter._id = match.outlet;
  const [outlets, sources, staff] = await Promise.all([
    Outlet.find(outletFilter).select('name code city active').lean(),
    Source.find().select('name color category active sortOrder').sort({ sortOrder: 1 }).lean(),
    User.find({ _id: { $in: facet.byStaff.map((s) => s._id).filter(Boolean) } }).select('name outlet').populate('outlet', 'name').lean(),
  ]);
  const oMap = Object.fromEntries(outlets.map((o) => [String(o._id), o]));
  const sMap = Object.fromEntries(sources.map((s) => [String(s._id), s]));
  const uMap = Object.fromEntries(staff.map((u) => [String(u._id), u]));

  // ---- Summary
  const s = facet.summary[0] || { walkins: 0, reviews: 0, purchases: 0, revenue: 0, repeat: 0, uniqueCustomers: 0, avgRating: null };
  const p = prev || { walkins: 0, reviews: 0, purchases: 0, revenue: 0 };
  const summary = {
    ...s,
    avgRating: s.avgRating ? Math.round(s.avgRating * 10) / 10 : null,
    reviewRate: pct(s.reviews, s.walkins),
    conversionRate: pct(s.purchases, s.walkins),
    avgPerDay: Math.round((s.walkins / range.days) * 10) / 10,
    activeOutlets: facet.byOutlet.length,
    previous: p,
    change: {
      walkins: change(s.walkins, p.walkins),
      reviews: change(s.reviews, p.reviews),
      purchases: change(s.purchases, p.purchases),
      revenue: change(s.revenue, p.revenue),
    },
  };

  // ---- Source-wise
  const bySource = facet.bySource
    .map((x) => ({
      sourceId: x._id,
      name: sMap[String(x._id)]?.name || 'Unknown',
      color: sMap[String(x._id)]?.color || '#888',
      category: sMap[String(x._id)]?.category,
      walkins: x.walkins,
      reviews: x.reviews,
      purchases: x.purchases,
      revenue: x.revenue,
      share: pct(x.walkins, s.walkins),
      reviewRate: pct(x.reviews, x.walkins),
      conversionRate: pct(x.purchases, x.walkins),
    }))
    .sort((a, b) => b.walkins - a.walkins);

  // ---- Outlet-wise (includes outlets with ZERO walk-ins so admin sees who is not logging)
  const matrixByOutlet = {};
  facet.matrix.forEach((m) => {
    const o = String(m._id.o);
    (matrixByOutlet[o] ||= {})[String(m._id.s)] = { walkins: m.walkins, reviews: m.reviews };
  });
  const outletStats = Object.fromEntries(facet.byOutlet.map((x) => [String(x._id), x]));
  const outletIds = new Set([
    ...outlets.filter((o) => o.active).map((o) => String(o._id)),
    ...facet.byOutlet.map((x) => String(x._id)),
  ]);
  const byOutlet = [...outletIds]
    .map((id) => {
      const x = outletStats[id] || { walkins: 0, reviews: 0, purchases: 0, revenue: 0 };
      const srcs = matrixByOutlet[id] || {};
      const topSourceId = Object.entries(srcs).sort((a, b) => b[1].walkins - a[1].walkins)[0]?.[0];
      return {
        outletId: id,
        name: oMap[id]?.name || 'Unknown outlet',
        code: oMap[id]?.code,
        city: oMap[id]?.city,
        walkins: x.walkins,
        reviews: x.reviews,
        purchases: x.purchases,
        revenue: x.revenue,
        reviewRate: pct(x.reviews, x.walkins),
        conversionRate: pct(x.purchases, x.walkins),
        share: pct(x.walkins, s.walkins),
        topSource: topSourceId ? sMap[topSourceId]?.name : null,
        sources: srcs,
      };
    })
    .sort((a, b) => b.walkins - a.walkins);

  // ---- Daily trend with empty days filled
  const dailyMap = Object.fromEntries(facet.daily.map((d) => [d._id, d]));
  const daily = [];
  if (range.days <= 400) {
    for (let d = range.fromYMD; d <= range.toYMD; d = addDays(d, 1)) {
      const x = dailyMap[d] || {};
      daily.push({ date: d, walkins: x.walkins || 0, reviews: x.reviews || 0, purchases: x.purchases || 0 });
    }
  } else {
    facet.daily.forEach((x) => daily.push({ date: x._id, walkins: x.walkins, reviews: x.reviews, purchases: x.purchases }));
  }

  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, walkins: facet.byHour.find((x) => x._id === h)?.walkins || 0 }));
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekdays = WD.map((name, i) => ({ day: name, walkins: facet.byWeekday.find((x) => x._id === i + 1)?.walkins || 0 }));

  const byStaff = facet.byStaff.map((x) => ({
    userId: x._id,
    name: uMap[String(x._id)]?.name || 'Unknown',
    outlet: uMap[String(x._id)]?.outlet?.name,
    entries: x.entries,
    reviews: x.reviews,
    reviewRate: pct(x.reviews, x.entries),
  }));

  // Best-performer highlights
  const withWalkins = byOutlet.filter((o) => o.walkins > 0);
  const highlights = {
    topWalkinOutlet: withWalkins[0] || null,
    topReviewOutlet: [...withWalkins].sort((a, b) => b.reviews - a.reviews)[0] || null,
    bestReviewRateOutlet: [...withWalkins].filter((o) => o.walkins >= 5).sort((a, b) => b.reviewRate - a.reviewRate)[0] || null,
    topSource: bySource[0] || null,
    zeroWalkinOutlets: byOutlet.filter((o) => o.walkins === 0).map((o) => o.name),
  };

  res.json({
    range: { from: range.fromYMD, to: range.toYMD, days: range.days },
    summary,
    highlights,
    bySource,
    byOutlet,
    sources: sources.filter((x) => x.active || facet.bySource.some((b) => String(b._id) === String(x._id))),
    daily,
    hours,
    weekdays,
    byPurpose: facet.byPurpose.map((x) => ({ name: x._id || 'Not set', walkins: x.walkins })),
    byCustomerType: facet.byCustomerType.map((x) => ({ name: x._id || 'Not set', walkins: x.walkins })),
    byStaff,
  });
});

module.exports = router;
