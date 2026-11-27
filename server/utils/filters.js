const mongoose = require('mongoose');
const { resolveRange } = require('./dateRange');
const { scopedOutlet } = require('../middleware/auth');

const toIds = (val) =>
  String(val || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => mongoose.isValidObjectId(s))
    .map((s) => new mongoose.Types.ObjectId(s));

/**
 * Builds a Mongo $match for walk-ins from query params:
 *   range/from/to, outlet (comma list), source (comma list), reviewed (yes|no), purchased (yes|no), q (search)
 * Outlet users are always forced to their own outlet.
 */
function buildWalkInMatch(req, { withDate = true } = {}) {
  const q = req.query;
  const match = {};
  let range = null;

  if (withDate && q.range !== 'all') {
    range = resolveRange(q);
    match.visitDate = { $gte: range.from, $lte: range.to };
  }

  const forced = scopedOutlet(req);
  if (forced) {
    match.outlet = new mongoose.Types.ObjectId(String(forced));
  } else {
    const outlets = toIds(q.outlet);
    if (outlets.length) match.outlet = { $in: outlets };
  }

  const sources = toIds(q.source);
  if (sources.length) match.source = { $in: sources };

  if (q.reviewed === 'yes') match.gmbReviewed = true;
  if (q.reviewed === 'no') match.gmbReviewed = false;
  if (q.purchased === 'yes') match.purchased = true;
  if (q.purchased === 'no') match.purchased = false;

  if (q.q && String(q.q).trim()) {
    const rx = new RegExp(String(q.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    match.$or = [{ customerName: rx }, { phone: rx }, { location: rx }, { sourceDetail: rx }];
  }

  return { match, range };
}

module.exports = { buildWalkInMatch, toIds };
