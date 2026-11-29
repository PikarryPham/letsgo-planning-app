// Past-trip read-only rule (AC-MO-16, AC-CL-14, AC-PU-11), shared by the Money, Checklist and Purchases routes.
//
// The pages call a trip "over" when `end_date < today` on the device (web/js/views/{checklist,purchases,money}.js),
// and then hide every write control. The server enforces the same rule, but it cannot know the device's timezone, so
// it only refuses once the end date is over *everywhere on Earth*: "today" is taken in the earliest timezone (UTC−12).
// A device never sees a write refused that its page still offered; a device far east may see the page read-only a few
// hours before the server starts refusing (harmless). Trips without an end date never end.
// To fix data after a trip, an owner moves the end date forward in Trip settings (the trip opens again).
'use strict';
const { HttpError } = require('../lib/http');

const LAG_MS = 12 * 3600 * 1000;

/** YYYY-MM-DD in UTC−12 (the last place on Earth where `today` is still today). */
const latestToday = (now = Date.now()) => new Date(now - LAG_MS).toISOString().slice(0, 10);

/** True when the trip's last day is over everywhere. */
const tripEnded = (trip, now = Date.now()) => !!(trip && trip.end_date && trip.end_date < latestToday(now));

/** Throw 409 `trip_ended` on writes to a trip that is over. Call after tripAccess(). */
// `what` = a Vietnamese phrase for the page (e.g. 'trang Chi tiêu'); English names still passed by older callers are mapped.
const WHAT_VI = { 'the checklist': 'trang Chuẩn bị', checklist: 'trang Chuẩn bị', money: 'trang Chi tiêu', purchases: 'trang Mua trước', 'this page': 'trang này' };

function assertTripOpen(ctx, what = 'trang này') {
  const page = WHAT_VI[String(what).toLowerCase()] || what;
  if (tripEnded(ctx.trip)) throw new HttpError(409, 'trip_ended', `Chuyến đi đã kết thúc nên ${page} chỉ xem được. Để sửa, Owner hãy dời ngày kết thúc trong Cài đặt chuyến đi.`);
}

module.exports = { tripEnded, assertTripOpen, latestToday };
