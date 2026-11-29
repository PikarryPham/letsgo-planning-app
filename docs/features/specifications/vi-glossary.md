# UI language: Vietnamese — glossary and rules

The app UI is Vietnamese (decided by the product owner, 2026-11-29). Code, identifiers, CSS classes, data keys, API
fields, log messages for developers and docs stay English. Use this glossary so every page says the same thing.

## Rules
1. Translate every user-visible string: labels, buttons, headings, placeholders, tooltips (`title`), `aria-label`,
   empty states, toasts, confirm dialogs, notices, and **error messages returned by the server** (`err.*('…')`).
2. Keep as is (do not translate): place names, hotel/airline/brand names (Booking, Klook, ICOCA, Vietnam Airlines),
   currency codes and symbols (VND, JPY, ₫, ¥), airport codes, flight numbers, user-entered data, and the technical
   terms below marked *(giữ)*.
3. Natural, short Vietnamese; sentence case; no exclamation marks; address the user as "bạn".
4. Do not change selectors (`data-*`, classes, ids) — tests rely on them. If a test matches visible text, update the
   test in the files you own and report E2E texts you changed.
5. `<html lang="vi">`.

## Navigation
| English | Vietnamese |
|---|---|
| Timeline | Lịch trình |
| Board | Bảng tổng |
| Stays | Chỗ ở |
| Money | Chi tiêu |
| Checklist | Chuẩn bị |
| Purchases | Mua trước |
| Changes | Thay đổi |
| Settings / Trip settings | Cài đặt / Cài đặt chuyến đi |
| Phone places: Today · Plan · Lists · Money · More | Hôm nay · Kế hoạch · Danh sách · Chi tiêu · Thêm |
| Your trips / All trips | Chuyến đi của bạn / Tất cả chuyến đi |
| Account | Tài khoản |

## Accounts, sharing, roles
| English | Vietnamese |
|---|---|
| Sign in / Sign out / Create an account | Đăng nhập / Đăng xuất / Tạo tài khoản |
| Email, Password, Display name | Email, Mật khẩu, Tên hiển thị |
| Join a trip / Join trip | Tham gia chuyến đi / Tham gia |
| Invite code / invite | Mã mời / lời mời |
| Owner / Editor / Viewer *(giữ)* | Owner / Editor / Viewer, with a Vietnamese hint where roles are explained: Owner = toàn quyền, Editor = được sửa kế hoạch, Viewer = chỉ xem (vẫn góp ý được) |
| Members | Thành viên |
| Traveller(s) / people | Người đi |
| "You are…" / "You: X" | "Bạn là…" / "Bạn: X" |
| Leave this trip | Rời chuyến đi |
| Trip not found | Không tìm thấy chuyến đi |

## Planning
| English | Vietnamese |
|---|---|
| Day 1 of 7 · 3 of 5 items | Ngày 1/7 · 3/5 mục |
| Morning / Afternoon / Evening / Night | Sáng / Chiều / Tối / Đêm |
| Compact / Explore / Bird's-eye | Gọn / Chi tiết / Toàn cảnh |
| Show / Filter | Hiển thị / Lọc |
| To decide / On hold / To review / To action | Cần quyết định / Tạm hoãn / Cần góp ý / Cần làm |
| Core & costed / All rows | Chính & có giá / Tất cả |
| Alternative(s) | Phương án khác |
| Fixed time | Giờ cố định |
| Action | Cần làm |
| Estimate (ESTIMATE tag) | Ước tính |
| incl. (price on another leg) | đã gồm |
| Free | Miễn phí |
| Not yet priced | Chưa có giá |
| Done / Not done | Xong / Chưa xong |
| Booked / Booked and paid / Booked (counts as done) | Đã đặt / Đã đặt và trả tiền / Đã đặt (tính là xong) |
| Item kinds: flight, transport, hotel, resto, sight, activity, shopping, tour, visa, rest, other | Chuyến bay, Di chuyển, Khách sạn, Ăn uống, Tham quan, Hoạt động, Mua sắm, Tour *(giữ)*, Visa *(giữ)*, Nghỉ ngơi, Khác |
| Flight journey / leg / Price, whole journey | Hành trình bay / chặng / Giá cả hành trình |
| in transit (night in the air) | đang bay |
| Check in / Check out | Check-in / Check-out *(giữ)* |
| Night k of n | Đêm k/n |
| Stay / Hotel | Chỗ ở / Khách sạn |
| Nights | đêm |
| Compare / Choose / Pick this instead / Undo pick / Your pick | So sánh / Chọn / Chọn phương án này / Hủy chọn / Bạn đã chọn |
| picked this / waiting for X | đã chọn / đang chờ X |
| Score | Điểm |

## Reviews and changes
| English | Vietnamese |
|---|---|
| Review / Your review | Góp ý / Góp ý của bạn |
| Confirm / Reject / Confirmed / Rejected / No review yet | Đồng ý / Không đồng ý / Đã đồng ý / Không đồng ý / Chưa góp ý |
| Note / Feedback / Feedback on the whole board | Ghi chú / Góp ý / Góp ý cho cả bảng |
| Agreed by both / Agreed by everyone / X's next | Cả hai đã đồng ý / Mọi người đã đồng ý / Đến lượt X |
| Addressed in v2 | Đã xử lý trong v2 |
| Saved / Saving… | Đã lưu / Đang lưu… |
| Version / Publish version / Unreleased changes | Phiên bản / Phát hành phiên bản / Thay đổi chưa phát hành |
| By / Suggested by | Bởi / Đề xuất bởi |
| Show all / Show less | Xem tất cả / Thu gọn |

## Money
| English | Vietnamese |
|---|---|
| Total per person / per person / pp / pax | Tổng mỗi người / mỗi người / /người / người |
| Planned / Paid / Remaining | Dự kiến / Đã trả / Còn lại |
| Expense / Add expense | Khoản chi / Thêm khoản chi |
| Paid by / Split / equally / shares / exact amounts / percent | Người trả / Chia / chia đều / theo phần / số tiền cụ thể / phần trăm |
| Fee | Phí |
| Exchange rate (FX) | Tỷ giá |
| Receipt | Hóa đơn |
| Balances / Settle up / Record a payment / Settlement | Số dư / Quyết toán / Ghi nhận thanh toán / Khoản thanh toán |
| Restore | Khôi phục |
| Charged | Đã bị trừ |
| Optional | Tùy chọn |

## Checklist and purchases
| English | Vietnamese |
|---|---|
| Prep / task | Chuẩn bị / việc |
| Packing / packed | Đồ mang theo / đã xếp |
| Due / overdue / days left | Hạn / quá hạn / còn N ngày |
| Buy by | Mua trước ngày |
| Group by | Nhóm theo |

## Offline and errors
| English | Vietnamese |
|---|---|
| Offline, showing the last copy | Đang ngoại tuyến, hiển thị bản lưu gần nhất |
| n changes wait on this device | n thay đổi đang chờ gửi trên thiết bị này |
| Waiting to send / Send now / Discard | Đang chờ gửi / Gửi ngay / Bỏ |
| Saved in this browser only: it is sent on your next visit | Đã lưu trên trình duyệt này: sẽ gửi khi bạn quay lại |
| Not saved: <reason> | Chưa lưu: <lý do> |
| This trip is over, so … is read-only | Chuyến đi đã kết thúc nên … chỉ xem được |
| Someone else changed this (409) | Người khác vừa sửa mục này |

## Common buttons
Save Lưu · Cancel Hủy · Delete Xóa · Edit Sửa · Add Thêm · Close Đóng · Share Chia sẻ · Copy Sao chép · Back Quay lại ·
Next Tiếp · Retry Thử lại · Yes Có · No Không.

## Formats (web/js/core/format.js)
- Numbers vi-VN: `22.735.000 ₫`; decimals with comma. Compact: ≥ 1 000 000 → `1,4 tr ₫`; thousands in short chips may
  stay `300k ₫`.
- Dates: weekday `Thứ Hai … Chủ Nhật`; long `Thứ Năm, 31 tháng 12, 2026`; short `31/12`; ranges `1–7/11/2027`.
- Relative time: `vừa xong`, `5 phút trước`, `3 giờ trước`, `hôm qua`, `2 ngày trước`.
