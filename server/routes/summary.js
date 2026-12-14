// GET /api/trips/:id/summary — header figures (total per person + breakdown, nights by city, days, checklist open).
// Also registers the cost provider used by the change log (cost delta per person).
'use strict';
const { sendJson } = require('../lib/http');
const { tripAccess } = require('../lib/access');
const { registerCostProvider } = require('../lib/changes');
const { summarize, totalPerPerson } = require('../domain/summary');

module.exports = function register(router, { db }) {
  registerCostProvider(totalPerPerson);
  router.get('/api/trips/:tripId/summary', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, await summarize(db, ctx.trip.id));
  });
};
