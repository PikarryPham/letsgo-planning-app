// Feedback hooks: modules react to a saved review inside the same transaction
// (e.g. Stays turns a unanimous "Pick this instead" into the chosen stay).
//   onFeedbackSaved(fn) — fn(ctx, { type, targetId, before, after }); may throw HttpError to abort the save.
'use strict';
const hooks = new Set();
const peopleHooks = new Set();
function onFeedbackSaved(fn) { hooks.add(fn); }
function runFeedbackHooks(ctx, event) { for (const fn of hooks) fn(ctx, event); }
// onPeopleChanged(fn) — fn(ctx) after travellers are linked/unlinked/deleted (claim, member removal, person delete),
// inside the same transaction (e.g. Stays re-checks pick consensus).
function onPeopleChanged(fn) { peopleHooks.add(fn); }
function runPeopleHooks(ctx) { for (const fn of peopleHooks) fn(ctx); }
module.exports = { onFeedbackSaved, runFeedbackHooks, onPeopleChanged, runPeopleHooks };
