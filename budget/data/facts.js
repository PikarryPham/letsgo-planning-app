// LỚP DỮ LIỆU NGÂN SÁCH — Quy định, kết luận nghiên cứu, ghi chú slide
// SINH TỰ ĐỘNG bởi tools/budget/build_budget_data.py — đừng sửa tay; sửa research/*.json hoặc rates.py rồi build lại.
window.budgetFacts = {
 "visa_rules": [
  {
   "question": "Người Việt cư trú tại TP.HCM nộp hồ sơ visa du lịch tự túc ở đâu? Có nộp trực tiếp tại Tổng Lãnh sự quán được không?",
   "answer": "Không nộp trực tiếp được. TLSQ TP.HCM ghi 'Cửa sổ tiếp nhận và trả kết quả: tại Các công ty ủy thác và Các công ty du lịch chỉ định (tour trọn gói)'; chỉ vợ/chồng/con người Nhật hoặc người vĩnh trú được nộp tại cửa sổ TLSQ. Danh sách công ty ủy thác (bản 11/2024) gồm 12 đơn vị, trong đó có VFS GLOBAL, Vietravel, Saigontourist, Transviet, JTB-TNT…; PDF ghi 'Không tiếp nhận hồ sơ cá nhân tại Tổng Lãnh sự quán Nhật Bản'. Phạm vi TLSQ TP.HCM: từ Đắk Lắk, Phú Yên trở vào Nam. Có thể nộp trước ngày nhập cảnh tối đa 3 tháng.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-01",
    "SRC-VISA-07",
    "SRC-VISA-11"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Có thể xin JAPAN eVISA khi đi du lịch tự túc từ Việt Nam không?",
   "answer": "Theo MOFA (chỉ đọc được snippet), eVISA cho người Việt cư trú tại Việt Nam áp dụng cho người 'participate in a packaged tour organized by designated travel agencies', thời gian lưu trú 15 ngày, chỉ hộ chiếu phổ thông. Không tìm thấy thông báo chính thức mở eVISA cho khách tự túc. Mô hình mặc định: visa dán (sticker) nộp qua VFS/công ty ủy thác.",
   "kind": "unverified",
   "official": false,
   "source_ids": [
    "SRC-VISA-13",
    "SRC-VISA-06"
   ],
   "verification_status": "UNVERIFIED"
  },
  {
   "question": "Thời gian xét duyệt chính thức là bao lâu?",
   "answer": "TLSQ TP.HCM: 'ít nhất là 05 ngày làm việc kể từ ngày Tổng Lãnh sự quán Nhật Bản thụ lý hồ sơ' (ví dụ: sáng thứ Hai nộp → chiều thứ Hai tuần sau có kết quả). VFS: 5 ngày làm việc không kể ngày nộp tại TP.HCM, nhưng phần tổng quan lại ghi 'tối thiểu 9 ngày làm việc'. Có thể kéo dài nếu phỏng vấn/bổ sung/chuyển về MOFA; cao điểm cuối 2–đầu 4 và cuối 9–cuối 10. Không xét cấp nhanh (trừ nhân đạo).",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-01",
    "SRC-VISA-11"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Bị từ chối visa có được hoàn lệ phí không? Có được nộp lại ngay không?",
   "answer": "VFS Việt Nam: lệ phí visa và phí dịch vụ trả tiền mặt khi nộp; 'All fees are non-refundable' / 'Tất cả các phí dịch vụ đều không được hoàn trả'. TLSQ TP.HCM: bị từ chối thì trong 06 tháng không được nộp lại cùng mục đích; không trả lời lý do từ chối. Lưu ý: một số bài cũ nói nộp tại Đại sứ quán thì 'đóng lệ phí khi có kết quả', và Tân Văn Lang hứa 'hoàn phí LSQ' – đó là cam kết của công ty, không phải quy định chính thức; VFS Nhật ở nước khác (Mông Cổ, Ấn Độ) có hoàn lệ phí visa khi bị từ chối, nhưng trang VFS Việt Nam ghi không hoàn.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-12",
    "SRC-VISA-11",
    "SRC-VISA-01",
    "SRC-VISA-21"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q1) Có mức số dư tiết kiệm tối thiểu chính thức không (ví dụ 100 triệu đồng)?",
   "answer": "KHÔNG. Danh mục chính thức của TLSQ TP.HCM chỉ yêu cầu 'Hồ sơ chứng minh khả năng chi trả chuyến đi (01 trong các giấy tờ sau)', không nêu con số tối thiểu. Visa nhiều lần cũng chỉ ghi 'đủ khả năng chi trả'/'đủ năng lực kinh tế', không có ngưỡng. Các con số 5.000 USD, 100–120 triệu, 200 triệu đồng chỉ xuất hiện trên blog/dịch vụ (Vietnam Airlines guide, Mytour, Vietnam Booking) – là kinh nghiệm, không phải quy định, và không có nguồn chính thức nào nói 100 triệu đồng bảo đảm hay giúp đậu visa. Hợp lý là số dư/thu nhập cần tương xứng với chi phí chuyến đi đã kê khai (suy luận, không phải quy định).",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-04"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q2) Có thời gian gửi tiết kiệm/giữ tiền bắt buộc không?",
   "answer": "Không có thời gian gửi tối thiểu trong danh mục chính thức. Quy định chỉ yêu cầu giấy xác nhận tiền gửi có kỳ hạn 'ghi rõ ngày gửi, kỳ hạn, ngày cấp' (tức cơ quan xét duyệt sẽ thấy ngày gửi) và, nếu dùng sao kê, là 'sao kê giao dịch tài khoản trả lương 6 tháng gần nhất'. Yêu cầu 'gửi ít nhất 3 tháng' là kinh nghiệm của blog/dịch vụ, không phải quy định.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q3) Sổ tiết kiệm, xác nhận số dư, sao kê tài khoản và giấy thu nhập có thay thế cho nhau được không?",
   "answer": "Có – theo danh mục du lịch tự túc chỉ cần MỘT trong bốn loại: (a) sao kê giao dịch tài khoản TRẢ LƯƠNG 6 tháng gần nhất; (b) giấy xác nhận số dư tiền gửi CÓ KỲ HẠN (ghi ngày gửi, kỳ hạn, ngày cấp); (c) sổ tiết kiệm có kỳ hạn (xuất trình bản gốc, nộp bản copy có dấu xác nhận ghi ngày của ngân hàng); (d) giấy chứng nhận thu nhập do cơ quan thẩm quyền cấp. Lưu ý: 'xác nhận số dư tài khoản thanh toán' (không kỳ hạn) KHÔNG được nêu tên trong danh mục du lịch tự túc – chỉ sao kê tài khoản lương; danh mục visa nhiều lần dùng cụm rộng hơn 'Giấy xác nhận số dư tiền gửi ngân hàng'. Nếu người khác chi trả: thêm giấy tờ nhân thân người chi trả và giấy tờ chứng minh quan hệ.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-04"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q4) Có quy định chính thức về hạn mức thẻ tín dụng không?",
   "answer": "Không tìm thấy. Danh mục chính thức (du lịch tự túc, nhiều lần) không nhắc đến thẻ tín dụng hay hạn mức tín dụng như một loại giấy tờ chứng minh tài chính. Hạn mức tín dụng là khoản vay có thể dùng, không phải tài sản của người xin visa.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-04"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q5) Có quy định chính thức về dư nợ thẻ tín dụng không?",
   "answer": "Không tìm thấy quy định chính thức nào về dư nợ thẻ tín dụng. Dư nợ tín dụng là nghĩa vụ trả nợ, không được tính là lợi thế hay bằng chứng tài chính trong mô hình.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "(Q6) Điều gì là quy định chính thức, điều gì chỉ là kinh nghiệm của đại lý/blog?",
   "answer": "CHÍNH THỨC (TLSQ TP.HCM): hộ chiếu + copy; đơn; 1 ảnh 4,5×3,5 cm trong 6 tháng; 1 trong 4 loại giấy chứng minh tài chính (Q3); lịch trình từng ngày; xác nhận đặt chỗ máy bay (không mua vé trước khi có visa); giấy tờ quan hệ người đi cùng; nộp qua công ty ủy thác/VFS; tối thiểu 5 ngày làm việc; từ chối = chờ 6 tháng. KINH NGHIỆM (không chính thức): số dư 5.000 USD/100–200 triệu; gửi ≥3 tháng; bắt buộc giấy xác nhận công việc/đơn nghỉ phép cho visa 1 lần (danh mục du lịch tự túc KHÔNG yêu cầu; chỉ visa nhiều lần yêu cầu 'Giấy chứng nhận công việc'); dịch thuật/công chứng; ảnh 45×45 mm (sai so với quy định); 'tỷ lệ đậu 98,9%'; dịch vụ 'chứng minh tài chính' hộ (rủi ro – TLSQ 'xử lý nghiêm trường hợp xin visa không đúng sự thật').",
   "kind": "mixed",
   "official": false,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-01",
    "SRC-VISA-04",
    "SRC-VISA-26",
    "SRC-VISA-23"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Có cần giấy xác nhận công việc, đơn xin nghỉ phép, sổ hộ khẩu/căn cước cho visa du lịch 1 lần không?",
   "answer": "Danh mục du lịch tự túc của TLSQ TP.HCM (bản 2024/6/3, còn trên trang tháng 4/2026) KHÔNG liệt kê giấy xác nhận công việc, đơn nghỉ phép hay sổ hộ khẩu/căn cước. Visa nhiều lần thì yêu cầu 'Giấy chứng nhận công việc' và bản giải trình. Công ty ủy thác có thể yêu cầu thêm – đó là yêu cầu của công ty, cần hỏi trực tiếp.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-04"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Ảnh visa kích thước bao nhiêu?",
   "answer": "4,5 cm (cao) × 3,5 cm (rộng), chụp trong vòng 6 tháng (TLSQ TP.HCM 'Hình 4.5cm×3.5cm'; VFS '3,5cm x 4,5cm'). Thông tin 45×45 mm trên một số blog là không khớp với quy định.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-02",
    "SRC-VISA-11",
    "SRC-VISA-26"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Trường hợp không phải hộ chiếu Việt Nam / không phải visa 1 lần thì thay đổi gì?",
   "answer": "(1) Hộ chiếu miễn visa Nhật (ví dụ Singapore, Malaysia, Brunei, Thái Lan, Indonesia có đăng ký… – danh sách cần tra MOFA, chưa xác minh trong lần nghiên cứu này): không mất lệ phí visa/VFS, nhưng từ khoảng năm tài khóa 2028 có thể phải đăng ký JESTA. (2) Người nước ngoài đang du lịch ngắn hạn tại Việt Nam: VFS ghi 'không thể nộp hồ sơ xin thị thực Nhật Bản tại đây'; người Indonesia/Philippines muốn nộp tại TLSQ phải có giấy tờ cư trú dài hạn tại VN. (3) Visa nhiều lần: 5.170.000 VND, cần đáp ứng điều kiện (đã đi Nhật trong 3 năm, lịch sử G7, hoặc đủ năng lực kinh tế) và thêm giấy chứng nhận công việc + giải trình. (4) Tour trọn gói của công ty chỉ định: lược bỏ chứng minh tài chính, có thể dùng eVISA, lưu trú ≤15 ngày, không tự đặt khách sạn. (5) Cư trú từ Gia Lai/Bình Định trở ra Bắc: nộp theo khu vực Đại sứ quán Hà Nội hoặc TLSQ Đà Nẵng.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-01",
    "SRC-VISA-04",
    "SRC-VISA-06",
    "SRC-VISA-11",
    "SRC-VISA-13"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Thuế xuất cảnh Nhật 2026 là bao nhiêu và đã nằm trong giá vé chưa?",
   "answer": "3.000 JPY/lần xuất cảnh từ 1/7/2026 (trước đó 1.000 JPY); hợp đồng vận chuyển ký trước 1/7/2026 vẫn 1.000 JPY (観光庁 diễn đạt là vé xuất đến 30/6/2026). Hãng bay thu hộ, 'In the vast majority of cases ... automatically factored into passengers' return ticket'. Miễn: trẻ dưới 2 tuổi, khách nối chuyến rời Nhật trong 24 giờ.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-16",
    "SRC-VISA-17",
    "SRC-VISA-19",
    "SRC-VISA-38"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Thành viên mang hộ chiếu Đức có cần visa Nhật không?",
   "answer": "Không cần visa cho chuyến du lịch ngắn hạn: Đức nằm trong danh sách 74 nước/vùng miễn visa của MOFA, được cấp lưu trú 90 ngày khi nhập cảnh (Note 8: có thể gia hạn tới 6 tháng). Không mất lệ phí visa / phí VFS. Cần hộ chiếu còn hạn suốt thời gian lưu trú và vé khứ hồi. Lưu ý: hệ thống khai báo trước JESTA dự kiến từ khoảng năm tài khóa 2028 — chưa áp dụng cho chuyến 11/2027 theo thông tin hiện có (chưa xác minh).",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-39"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Nhóm 3–4 người là bạn bè (1 người hộ chiếu Đức) nộp visa thế nào?",
   "answer": "Mỗi người hộ chiếu VN nộp một bộ hồ sơ riêng nhưng nộp cùng nhau như một nhóm: đánh số thứ tự (1), (2), (3)… ở góc trên bên phải tờ khai và mọi giấy tờ (số dư, vé, lịch trình); nhóm từ 3 người trở lên phải kèm sơ đồ thể hiện quan hệ giữa những người xin visa; quan hệ bạn bè chứng minh bằng ảnh chụp chung nhìn rõ mặt, không kính râm/mũ (không cần đủ mọi người trong 1 ảnh). Nếu đi cùng người không xin visa (người bạn hộ chiếu Đức) thì lịch trình nên thể hiện và chứng minh quan hệ với người đó. Sắp xếp và đánh số toàn bộ hồ sơ trước khi nộp.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-41",
    "SRC-VISA-42"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Giấy tờ phải mới đến mức nào? Khi nào nộp được?",
   "answer": "Mọi giấy tờ trong hồ sơ phải được cấp trong vòng 3 tháng tính đến ngày nộp (ĐSQ, chú ý 8); ảnh 4,5 × 3,5 cm chụp trong 6 tháng (TLSQ TP.HCM). Nộp sớm nhất 3 tháng trước ngày nhập cảnh; visa 1 lần hiệu lực 3 tháng kể từ ngày cấp. Thời gian xét: tối thiểu 5 ngày làm việc (TLSQ TP.HCM, qua công ty ủy thác) / 6 ngày làm việc tại ĐSQ Hà Nội từ 1/2/2024; có thể vài tuần nếu yêu cầu bổ sung hoặc phỏng vấn; không xét cấp sớm. ĐSQ khuyến cáo chỉ mua vé máy bay sau khi có visa (hồ sơ dùng bản in giữ chỗ / hành trình bay).",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-01",
    "SRC-VISA-41",
    "SRC-VISA-42",
    "SRC-VISA-44"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Lịch trình nộp kèm hồ sơ phải chi tiết đến mức nào?",
   "answer": "Theo từng ngày: ngày giờ đến/về, số hiệu chuyến bay, sân bay nhập/xuất cảnh, địa điểm và hoạt động cụ thể (không ghi chung chung «Tokyo», «Kyoto»), nơi ở có tên, địa chỉ, số điện thoại khách sạn. Các ngày cùng hoạt động có thể gộp «từ ngày … đến ngày …». Có mẫu PDF Travel Itinerary / Itinerary in Japan (cột Date · Activity Plan · Contact · Accommodation).",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-41",
    "SRC-VISA-42",
    "SRC-VISA-45"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "question": "Bản photocopy / ảnh có bị coi là giả mạo không?",
   "answer": "ĐSQ cảnh báo giấy tờ photocopy «có thể bị coi là giả mạo nếu như các giấy tờ này sử dụng xử lí bằng AI và phông chữ bị lỗi»; hồ sơ có chỉnh sửa ảnh sẽ không được tiếp nhận; nộp giấy tờ giả mạo hoặc khai sai sự thật sẽ bị từ chối. → Không dùng dịch vụ «làm đẹp» sao kê / chứng minh tài chính.",
   "kind": "official",
   "official": true,
   "source_ids": [
    "SRC-VISA-42",
    "SRC-VISA-44"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  }
 ],
 "transit": [
  {
   "hub": "HAN",
   "rule_for_vn_passport": "Chặng nội địa SGN–HAN rồi bay quốc tế từ HAN: công dân Việt Nam không cần visa. Thủ tục xuất cảnh làm tại HAN (nhà ga quốc tế T2); cần chuyển nhà ga nội địa T1 → T2 và thời gian nối chuyến đủ dài nếu vé riêng.",
   "requires_visa_if": "Không bao giờ (với hộ chiếu Việt Nam).",
   "source_ids": [],
   "verification_status": "DERIVED_ESTIMATE"
  },
  {
   "hub": "TPE",
   "rule_for_vn_passport": "Quá cảnh airside tại Taoyuan (không qua cửa nhập cảnh) theo thông lệ không cần giấy phép (chưa tìm được trang chính thức nói rõ). Nếu phải nhập cảnh Đài Loan (vé tách/self-transfer phải lấy hành lý, ngủ khách sạn ngoài sân bay): công dân Việt Nam có thể xin TAC online nếu có visa Nhật còn hiệu lực hoặc hết hạn <10 năm; TAC hiệu lực 90 ngày, lưu trú 30 ngày/lần. Snippet NIA: dùng visa Nhật thì phải xuất trình bằng chứng đã nhập cảnh Nhật HOẶC vé đi Nhật đã xác nhận.",
   "requires_visa_if": "Đổi sân bay TSA (Songshan) ↔ TPE (Taoyuan): hai sân bay khác nhau nên BẮT BUỘC nhập cảnh Đài Loan (suy luận cấu trúc) → cần TAC (khi có visa Nhật hợp lệ) hoặc visa Đài Loan; cũng cần khi vé tách phải check-in lại hoặc ngủ qua đêm ngoài khu quá cảnh.",
   "source_ids": [
    "SRC-VISA-29",
    "SRC-VISA-30"
   ],
   "verification_status": "UNVERIFIED"
  },
  {
   "hub": "HKG",
   "rule_for_vn_passport": "Người Việt hộ chiếu phổ thông cần visa để vào Hồng Kông, NGOẠI TRỪ quá cảnh trực tiếp bằng đường hàng không và không rời khu quá cảnh sân bay (Việt Nam không thuộc nhóm '*' cần visa cả khi airside).",
   "requires_visa_if": "Rời khu quá cảnh (vé tách phải lấy hành lý/check-in lại, ngủ khách sạn ngoài sân bay, đi chơi trong layover) → cần visa thăm/quá cảnh Hồng Kông (từ 25/10/2023 có visa nhiều lần 24 tháng cho người đủ điều kiện).",
   "source_ids": [
    "SRC-VISA-31",
    "SRC-VISA-32"
   ],
   "verification_status": "OFFICIAL_VERIFIED"
  },
  {
   "hub": "PEK",
   "rule_for_vn_passport": "Từ thông báo 20/8/2026, Việt Nam được thêm vào chính sách miễn visa quá cảnh 240 giờ của Trung Quốc (57 nước, 65 cửa khẩu chỉ định): cần giấy tờ còn hạn ≥3 tháng và vé đi tiếp tới nước/vùng THỨ BA có ghế xác nhận trong 240 giờ (ví dụ SGN→PEK→Tokyo hợp lệ; SGN→PEK→SGN không hợp lệ). Quá cảnh airside nối chuyến quốc tế–quốc tế thường không cần visa (chưa đọc trang NIA Trung Quốc về quy định 24 giờ).",
   "requires_visa_if": "Không đi nước thứ ba, quá 240 giờ, hoặc sân bay nhập cảnh không thuộc danh sách cửa khẩu chỉ định (chưa xác nhận PEK có trong danh sách – rất có thể có nhưng UNVERIFIED); cần kiểm tra hãng bay có chấp nhận và biên phòng quyết định cuối cùng.",
   "source_ids": [
    "SRC-VISA-33"
   ],
   "verification_status": "UNVERIFIED"
  },
  {
   "hub": "ICN",
   "rule_for_vn_passport": "Quá cảnh airside tại Incheon (không nhập cảnh) theo thông lệ không cần visa (chưa đọc trang chính thức về airside). Chương trình miễn visa nhập cảnh khi quá cảnh 30 ngày yêu cầu visa/thường trú của Canada, Mỹ, Úc, New Zealand hoặc nước châu Âu – visa Nhật KHÔNG đủ điều kiện. Chương trình Incheon transit tour có điều kiện riêng (vé nối chuyến trong 72 giờ).",
   "requires_visa_if": "Cần ra khỏi sân bay (vé tách, ngủ đêm ngoài) mà không có visa Mỹ/Canada/Úc/NZ/châu Âu hợp lệ hoặc không tham gia transit tour → cần visa Hàn Quốc.",
   "source_ids": [
    "SRC-VISA-34"
   ],
   "verification_status": "UNVERIFIED"
  },
  {
   "hub": "BKK",
   "rule_for_vn_passport": "Quá cảnh airside không cần visa. Nếu cần nhập cảnh (vé tách, ngủ qua đêm): nguồn bên thứ ba cho biết hộ chiếu phổ thông Việt Nam được miễn visa 30 ngày (song phương/ASEAN); trang TAT về chính sách mới 15/9/2026 không liệt kê Việt Nam nhưng nói các thỏa thuận song phương tiếp tục áp dụng.",
   "requires_visa_if": "Thông thường không cần visa kể cả khi nhập cảnh ngắn ngày (UNVERIFIED với nguồn chính thức Thái Lan).",
   "source_ids": [
    "SRC-VISA-35",
    "SRC-VISA-36"
   ],
   "verification_status": "UNVERIFIED"
  },
  {
   "hub": "MNL",
   "rule_for_vn_passport": "Quá cảnh airside không cần visa. Nếu phải nhập cảnh (đổi nhà ga NAIA T1↔T3 bằng xe ngoài khu hạn chế, vé tách, qua đêm): người Việt được miễn visa ngắn hạn theo các nguồn tổng hợp – 21 ngày (Vietnam Booking) hoặc 30 ngày (trang tổng hợp ASEAN); mâu thuẫn, chưa có nguồn chính thức.",
   "requires_visa_if": "Thông thường không cần visa cho thời gian ngắn; cần vé đi tiếp/khứ hồi, hộ chiếu ≥6 tháng (theo nguồn bên thứ ba).",
   "source_ids": [
    "SRC-VISA-36"
   ],
   "verification_status": "UNVERIFIED"
  }
 ],
 "visa_open_questions": [
  "Phí dịch vụ VFS hiện hành có còn 200.000 đ/hồ sơ không (trang VFS còn bảng lệ phí cũ)? Có thu thêm phí chuyển phát/SMS không và giá bao nhiêu?",
  "Nếu chọn công ty ủy thác khác (Vietravel, Saigontourist, Transviet…) thì phí dịch vụ bao nhiêu và họ có yêu cầu thêm giấy tờ ngoài danh mục TLSQ (xác nhận công việc, đơn nghỉ phép, căn cước, dịch thuật) không?",
  "Danh sách công ty ủy thác 2026 có còn VFS Global và các công ty trong bản 11/2024 không?",
  "Từng thành viên đoàn dùng loại chứng minh tài chính nào trong 4 loại (sao kê lương 6 tháng / xác nhận tiền gửi có kỳ hạn / sổ tiết kiệm có kỳ hạn / giấy thu nhập)? Nếu một người chi trả cho người khác: chuẩn bị giấy tờ nhân thân người chi trả + giấy tờ quan hệ.",
  "Thời điểm nộp: nên nộp sớm (tối đa 3 tháng trước ngày nhập cảnh), tránh cao điểm cuối 9–cuối 10; chỉ xuất vé máy bay sau khi có visa (TLSQ khuyến cáo) – cân nhắc giá vé giữ chỗ/vé hoàn được.",
  "Có thành viên nào mang hộ chiếu khác (miễn visa Nhật) hoặc đủ điều kiện visa nhiều lần (đã đi Nhật trong 3 năm gần đây) không?",
  "Nếu bay nối chuyến: vé có phải một vé xuyên suốt (through-check hành lý) không? Có đổi sân bay (TSA↔TPE) hay qua đêm ngoài sân bay không? Nếu có, cần TAC Đài Loan / visa HK / visa Hàn tương ứng.",
  "Với PEK: xác nhận Beijing Capital có trong danh sách 65 cửa khẩu của chính sách 240 giờ và ngày hiệu lực áp dụng cho người Việt.",
  "Kiểm tra breakdown thuế của vé máy bay có gồm thuế xuất cảnh Nhật 3.000 JPY (mã thuế thường hiển thị trên vé) để không tính trùng.",
  "Chính sách hoàn lệ phí khi bị từ chối: hỏi lại VFS/công ty ủy thác (VFS Việt Nam ghi không hoàn; một số công ty hứa hoàn lệ phí lãnh sự).",
  "Lệ phí visa áp dụng cho hồ sơ thụ lý từ 1/4/2027 (năm tài khóa 2027) — chưa công bố; kiểm tra lại sau 1/4/2027. Mức 2.590.000đ / 5.170.000đ đã xác nhận trên trang ĐSQ cho 1/7/2026–31/3/2027.",
  "TLSQ TP.HCM: danh mục có yêu cầu giấy chứng nhận công tác như khu vực Hà Nội không? (ảnh chụp mục 1–7 không có; trang Hà Nội 2024 có) — chụp phần dưới mục 7 của trang visa_dulich_tutuc.html.",
  "Danh sách ĐẠI LÝ ỦY THÁC (du lịch tự túc) khu vực TLSQ TP.HCM bản mới — PDF người dùng gửi là danh sách công ty du lịch chỉ định (tour trọn gói) khu vực Hà Nội 10/2026."
 ],
 "visa_notes": [
  "Du lịch tự túc ở khu vực TLSQ TP.HCM không nộp trực tiếp được — phải qua công ty ủy thác (VFS Global, Vietravel, Saigontourist…). Lệ phí và phí dịch vụ không hoàn khi bị từ chối; bị từ chối thì 6 tháng không nộp lại cùng mục đích.",
  "Lệ phí 1 lần 2.590.000đ / nhiều lần 5.170.000đ cho hồ sơ thụ lý 1/7/2026–31/3/2027 (bảng lệ phí Đại sứ quán, trang ghi 2026/6/25). Chuyến 10–11/2027 sẽ nộp hồ sơ khoảng 7–10/2027 → áp mức năm tài khóa 2027, chưa công bố.",
  "Thời gian xét: tối thiểu 5 ngày làm việc (TLSQ TP.HCM) / 6 ngày làm việc (ĐSQ Hà Nội, từ 1/2/2024); có thể vài tuần. Nộp sớm nhất 3 tháng trước ngày nhập cảnh; mọi giấy tờ cấp trong vòng 3 tháng; ảnh chụp trong 6 tháng. Chỉ mua vé máy bay sau khi có visa → hồ sơ dùng bản in giữ chỗ.",
  "Nhóm 3 người hộ chiếu VN nộp cùng nhau: đánh số (1), (2), (3) trên mọi giấy tờ, kèm sơ đồ quan hệ (bắt buộc khi ≥ 3 người) và ảnh chụp chung nhìn rõ mặt. Người hộ chiếu Đức miễn visa (≤ 90 ngày).",
  "Trọn gói qua công ty dịch vụ (ví dụ Visana miền Nam 5.940.000đ gồm lệ phí + VAT) ≈ gấp 2,3 lần tự nộp qua VFS (lệ phí + 200.000đ). Mức 'sổ tiết kiệm tối thiểu 5.000 USD' là yêu cầu của đại lý, danh mục chính thức không nêu mức tối thiểu.",
  "Thuế xuất cảnh Nhật 3.000 JPY (từ 1/7/2026) thường đã nằm trong giá vé máy bay — mô hình KHÔNG cộng riêng để tránh tính trùng.",
  "Không có trong mô hình: dịch vụ 'chứng minh tài chính' do một số công ty quảng cáo — rủi ro bị đánh giá là hồ sơ không trung thực."
 ],
 "visa_docs_costs_note": "Checklist chính thức (du lịch tự túc) KHÔNG yêu cầu giấy xác nhận công việc, đơn nghỉ phép, dịch thuật hay công chứng — chỉ phát sinh nếu công ty ủy thác yêu cầu thêm. Chứng thực bản sao 2.000đ/trang (Bộ Tài chính) nếu cần.",
 "connect_notes": [
  "Tỷ giá dùng trong mô hình = giá bán JPY của Vietcombank (giá bạn phải trả khi mua yên); chênh lệch mua–bán tiền mặt ~6–7% nên đổi một phần, phần còn lại quẹt thẻ / rút ATM (Seven Bank 110–220 JPY/lần).",
  "Miễn thuế từ 1/11/2026 chuyển sang hoàn tiền: trả giá đã gồm 10% thuế, hải quan xác nhận ở sân bay rồi mới hoàn — cần tạm ứng tiền thuế khi mua sắm (chỉ ảnh hưởng khoản tùy chọn).",
  "Bảo hiểm: nhiều hãng xếp Nhật vào vùng 'Toàn cầu' chứ không phải 'Châu Á' — chọn đúng vùng khi mua; biểu phí trong mô hình là bản cũ, cần báo giá lại.",
  "eSIM: nhu cầu ~1,7 GB/ngày (Excel cũ) → 10–15 GB cho 6–8 ngày; gói không giới hạn đắt hơn ~2 lần."
 ],
 "sights_note": "Điểm công viên / khu phố không bán vé được tính 0¥ với nhãn Giả định. Đặt trước: Fukui Dinosaur Museum (bắt buộc, nghỉ 11/11 và 25/11), Nijo Honmaru. Tofuku-ji tăng giá mùa thu từ 14/11.",
 "limitations": [
  "Năm đi chưa chốt: giá máy bay / phòng là báo giá thực của các ngày tương tự đang mở bán, quy đổi cho đầu tháng 11 bằng công thức (xem từng đơn giá) — không phải báo giá đặt được cho ngày của bạn.",
  "Các trang chính thức của Đại sứ quán / TLSQ / VFS trả lỗi 403 từ máy nghiên cứu; quy định visa đọc qua bản lưu Internet Archive (2025–04/2026) và báo chí — cần đối chiếu lại khi nộp.",
  "Điểm trải nghiệm là mô hình so sánh tương đối với trọng số giả định; không đo được sở thích cá nhân.",
  "Thời điểm lá thu là mức điển hình nhiều năm (data/locations.js → autumn_peak), mỗi năm lệch ±1 tuần.",
  "Giá ăn uống dựa trên thực đơn chuỗi; nhà hàng đặc sản / izakaya là ước tính có phần giả định.",
  "Không gồm: mua sắm, quà (tùy chọn, tự đặt), chi phí trước chuyến tại Việt Nam ngoài visa (đi sân bay SGN, hành lý mua thêm ngoài vé)."
 ],
 "experience_formula": "10 × ngày tham quan + 2 × điểm lá thu đúng dịp (tối đa 2/ngày) − 3 × giờ di chuyển liên vùng/đưa đón − 2 × số lần đổi chỗ ở (trọng số là giả định)",
 "tier_note": "Cùng tuyến và số ngày với phương án khuyến nghị; mỗi mức đổi đồng thời loại phòng, mức ăn, số điểm tham quan, phương tiện và loại vé máy bay.",
 "recommend_rule": "Quy tắc chọn (budget/model.js → recommend), so với trần bằng MỨC GIỮA; dải thấp–cao là cực trị cùng lúc của mọi dòng, chỉ để thấy rủi ro: chỉ xét chỗ ở có phòng riêng (bỏ giường dorm / capsule — thành viên nữ ở phòng riêng); Tiết kiệm = rẻ nhất trong các kịch bản 6N5Đ; Cân bằng = business hotel phòng riêng + ăn cân bằng + tàu + bay thẳng có điểm trải nghiệm / triệu đồng cao nhất ≤ 35 triệu, nếu không có thì căn hộ nguyên căn ≥ 2 phòng ngủ; Trải nghiệm = điểm trải nghiệm cao nhất ≤ 35 triệu. Giá phòng theo báo giá 2027 của khoảng ngày đang chọn.",
 "breakeven": [
  {
   "itinerary": "(1) KIX → Osaka → Nara (đi về trong ngày) → Kyoto → Kanazawa → KIX (về bằng tàu), trong ≤7 ngày",
   "verdict": "Pass có lợi ~1,960 yen/người (vé lẻ rẻ nhất 20,960 vs pass 19,000) — NHƯNG chỉ khi ngày đến KIX và ngày bay về KIX nằm trong 7 ngày liên tiếp (lịch 6N5Đ vừa khít). Mỗi chuyến đi tạt JR thêm (Uji/Fushimi Inari, Kaga Onsen bằng Shinkansen) làm khoản lợi tăng. Nếu chuyến dài hơn 7 ngày, phải mua vé lẻ cho đoạn ngoài pass và pass có thể lỗ.",
   "arithmetic": "Vé lẻ rẻ nhất = Nankai KIX→Namba 970 + Kintetsu Namba↔Nara 680×2 = 1,360 + Hankyu Umeda→Kyoto 410 + Kyoto→Kanazawa vé suốt 7,520 + Kanazawa→KIX 10,700 = 20,960. (Nếu đi toàn JR tương đương: HARUKA giảm giá →Tennoji 1,600 + JR Namba↔Nara 580×2 + JR Osaka→Kyoto 580 + 7,520 + 10,700 = 21,560.) Pass 19,000 + phụ phí 0 → tiết kiệm 20,960 − 19,000 = 1,960 (hoặc 2,560 so với toàn JR). Mùa cao điểm (+200/tàu) làm vé lẻ đắt thêm ~800. Kiểm tra phương án Kansai WIDE (12,000) + Tsuruga↔Kanazawa Shinkansen 5,280×2 = 22,560 > 19,000 (GIẢ ĐỊNH Kansai Wide phủ tới Tsuruga – chưa xác nhận) → không tốt hơn. JR Pass 7 ngày 50,000 → lỗ ~29,000.",
   "inputs": [
    "TRN-KIX-NAMBA-NANKAI-EXP",
    "TRN-NAMBA-KNARA-KINTETSU",
    "TRN-UMEDA-KAWARAMACHI-HANKYU",
    "TRN-KYOTO-KANAZAWA-THROUGH",
    "TRN-KANAZAWA-KIX-RAIL",
    "TRN-KIX-TENNOJI-HARUKA-DISC",
    "TRN-JRNAMBA-NARA-JR",
    "TRN-OSA-KYO-JR",
    "TRN-PASS-KANSAI-HOKURIKU",
    "TRN-PASS-KANSAI-WIDE",
    "TRN-TSURUGA-KANAZAWA-SHINKANSEN",
    "TRN-PASS-JRP-7D"
   ]
  },
  {
   "itinerary": "(2) KIX → Osaka → Kyoto → Fukui → Kanazawa → Komatsu Airport (một chiều lên phía bắc)",
   "verdict": "KHÔNG nên mua pass: vé lẻ (tàu nhanh) 12,050 vs pass 19,000 + bus KMQ 1,400 = 20,400 → pass lỗ ~8,350 yen/người. Chỉ hòa vốn nếu đi thêm ≥8,350 yen chặng JR trong 7 ngày. Bản tiết kiệm (Thunderbird + Hapi-line, tàu thường Fukui→Kanazawa) chỉ ~8,800.",
   "arithmetic": "Vé lẻ = Nankai 970 + Hankyu Osaka→Kyoto 410 + Kyoto→Fukui vé suốt TB+Shinkansen 5,730 + Fukui→Kanazawa Shinkansen chỉ định 3,540 + bus Kanazawa→KMQ 1,400 = 12,050. Với pass: 19,000 + 1,400 (bus không thuộc pass) = 20,400 → chênh 20,400 − 12,050 = 8,350. Bản tiết kiệm: 970 + 410 + Kyoto→Fukui TB+Hapi-line 4,360 + Fukui→Kanazawa tàu thường 1,660 + 1,400 = 8,800. Lưu ý: vé suốt Kyoto→Kanazawa 7,520 rẻ hơn 5,730 + 3,540 = 9,270 nhưng phí tốc hành của vé suốt chỉ dùng khi chuyển tàu cùng ngày tại Tsuruga; dừng chơi ở Fukui có thể phải mua vé tốc hành riêng (quy tắc 途中下車 chưa kiểm chứng).",
   "inputs": [
    "TRN-KIX-NAMBA-NANKAI-EXP",
    "TRN-UMEDA-KAWARAMACHI-HANKYU",
    "TRN-KYOTO-FUKUI-THROUGH",
    "TRN-FUKUI-KANAZAWA-SHINKANSEN",
    "TRN-KANAZAWA-KMQ-BUS",
    "TRN-FUKUI-KANAZAWA-LOCAL",
    "TRN-KYOTO-KANAZAWA-THROUGH",
    "TRN-PASS-KANSAI-HOKURIKU"
   ]
  },
  {
   "itinerary": "(3) Chỉ Kansai: KIX → Osaka → Nara → Kyoto → KIX",
   "verdict": "KHÔNG nên mua pass: vé lẻ 4,270 (hoặc 5,110 nếu về KIX bằng HARUKA giảm giá) rẻ hơn pass 4 ngày 6,700 và Kansai WIDE 12,000. Dùng ICOCA + mua HARUKA giảm giá một chiều Kyoto→KIX nếu muốn nhanh. Pass 1 ngày 2,700 chỉ bằng giá HARUKA giảm giá Kyoto→KIX – lợi khi trong cùng ngày có thêm chặng JR.",
   "arithmetic": "Vé lẻ rẻ nhất = Nankai KIX→Namba 970 + Kintetsu Namba→Nara 680 + Kintetsu Nara→Kyoto 760 + JR rapid Kyoto→KIX 1,860 = 4,270. Bản nhanh: thay 1,860 bằng HARUKA giảm giá 2,700 → 5,110. Pass 4 ngày 6,700 (yêu cầu 4 ngày liên tiếp phủ cả ngày đến và ngày đi; nếu ở lâu hơn thì không phủ được cả hai đầu) → lỗ 6,700 − 4,270 = 2,430 (hoặc 1,590 so với bản nhanh). Kansai WIDE 12,000 → lỗ 7,730.",
   "inputs": [
    "TRN-KIX-NAMBA-NANKAI-EXP",
    "TRN-NAMBA-KNARA-KINTETSU",
    "TRN-KYOTO-KNARA-KINTETSU",
    "TRN-KIX-KYOTO-JR-RAPID",
    "TRN-KIX-KYOTO-HARUKA-DISC",
    "TRN-PASS-KANSAI-AREA",
    "TRN-PASS-KANSAI-WIDE"
   ]
  }
 ],
 "transport_guidance": [
  "Vé suốt Kyoto → Kanazawa (Thunderbird + Hokuriku Shinkansen) rẻ hơn mua hai vé rời ~1.000–1.200¥ — luôn mua vé suốt khi đổi tàu ở Tsuruga.",
  "Kansai-Hokuriku Area Pass (7 ngày, 19.000¥) chỉ hòa vốn khi đi KIX → Hokuriku → về KIX bằng tàu trong ≤ 7 ngày liên tiếp; ra ở Komatsu hoặc chỉ ở Kansai thì vé lẻ rẻ hơn.",
  "Chỉ Kansai: Nankai / Kintetsu / Hankyu + ICOCA rẻ hơn mọi pass JR; HARUKA giảm giá cho khách nước ngoài (2.700¥ Kyoto ⇄ KIX) đáng mua khi cần nhanh.",
  "Bus đường dài Kyoto/Osaka ⇄ Kanazawa có lúc rẻ bằng một nửa tàu (giá động 2.800–7.000¥) nhưng mất 4–6 giờ — đáng khi đi 1 chiều vào ngày không có lịch tham quan.",
  "Đi tàu thường thay Shinkansen giữa Kanazawa ⇄ Fukui tiết kiệm ~1.550¥/chiều, mất thêm ~50 phút.",
  "Không nên mua JR Pass toàn quốc (50.000¥ / 7 ngày) cho tuyến Kansai–Hokuriku: tổng vé lẻ cả chuyến thấp hơn nhiều."
 ],
 "local_notes": [
  "Kyoto: bus 230¥/lượt; vé 1 ngày subway & bus 1.100¥ hòa vốn từ lượt thứ 5. Vé 1 ngày chỉ bus đã bị bỏ. Kế hoạch giá bus riêng cho du khách (350–400¥) chưa có hiệu lực tháng 11/2026.",
  "Kanazawa: Hokutetsu One Day Pass 800¥; bus Hokutetsu thường và Loop Bus KHÔNG nhận ICOCA.",
  "ICOCA: 2.000¥ gồm 500¥ cọc (hoàn khi trả thẻ ở ga JR West) — tiền nạp dùng trả vé nên không cộng thêm vào tổng.",
  "Gửi vali Yamato giữa các thành phố: chưa lấy được bảng giá chính thức (tham khảo cùng vùng 2.630–3.020¥/kiện) — đáng cân nhắc khi đổi chỗ ở nhiều lần."
 ],
 "lodging_tax_summary": [
  "Kyoto City (京都市): 0–5,999¥ → 200¥ · 6,000–19,999¥ → 400¥ · 20,000–49,999¥ → 1000¥ · 50,000–99,999¥ → 4000¥ · 100,000–∞¥ → 10000¥ (từ 2026-03-01)",
  "Osaka Prefecture (大阪府) – gồm Osaka City: 0–4,999¥ → 0¥ · 5,000–14,999¥ → 200¥ · 15,000–19,999¥ → 400¥ · 20,000–∞¥ → 500¥ (từ 2025-09-01)",
  "Kanazawa City (金沢市): 0–4,999¥ → 0¥ · 5,000–19,999¥ → 200¥ · 20,000–∞¥ → 500¥ (từ 2024-10-01)",
  "Ishikawa Prefecture (石川県) – cấp tỉnh: Không tìm thấy thuế lưu trú cấp tỉnh hay kế hoạch ban hành. Chưa xác minh bằng nguồn chính thức.",
  "Fukui Prefecture / Fukui City (福井県・福井市): Không tìm thấy thuế lưu trú hay kế hoạch ban hành. Chưa xác minh bằng nguồn chính thức – mô hình nên để 0 kèm cờ UNVERIFIED hoặc dự phòng 200 yên/người/đêm (ASSUMPTION).",
  "Nara (奈良県・奈良市): Nara City từng định áp dụng (~200 yên) nhưng hoãn năm 2020; không tìm thấy thông tin áp dụng mới. Chưa xác minh chính thức. Thường chỉ đi trong ngày."
 ],
 "acc_season_note": "Mùa lá thu: cùng một chỗ ở, Kyoto ngày 10/11 đắt ~2 lần và 24/11 đắt ~3 lần tháng 1; Osaka và Fukui gần như không tăng, Kanazawa ×1,1–1,7. Ngày 4/11/2027 mới mở bán một phần (thiếu phòng rẻ) nên đầu thấp có thể còn giảm khi gần ngày. Fukui không có hostel/capsule trên Trip.com và Hostelworld.",
 "acc_notes": {
  "hostel_dorm": "giá theo giường; phòng tắm chung",
  "capsule": "giá theo người; không có ở Fukui",
  "guesthouse": "phòng riêng, thường WC chung",
  "business_hotel": "phòng nhỏ có WC riêng, gần ga",
  "hotel": "phòng rộng hơn; dải giá rộng",
  "apartment": "nguyên căn, lợi khi 3–4 người",
  "apartment_multi": "nguyên căn ≥ 2 phòng ngủ — mỗi người/nhóm có phòng riêng; giá theo khoảng ngày 2027",
  "ryokan": "thường gồm bữa tối + sáng"
 },
 "duration_note": "Dưới 6 ngày, chặng bay + đưa đón chiếm tỷ trọng lớn; trên 8 ngày, lưu trú + ăn uống đẩy tổng vượt 35 triệu nếu ở Kyoto.",
 "risks": [
  {
   "risk": "Giá vé máy bay tăng khi mua muộn",
   "impact": "vé là khoản lớn nhất (~30–40% tổng)",
   "mitigation": "theo dõi giá 3–4 tháng trước; mua sau khi có visa nhưng chọn vé đổi được",
   "affects": "vé máy bay"
  },
  {
   "risk": "Kyoto hết phòng rẻ mùa lá thu",
   "impact": "giá/người/đêm có thể gấp 2–3 lần",
   "mitigation": "đặt sớm phòng hủy miễn phí, hoặc ở Osaka đi Kyoto trong ngày (Scenario E/F)",
   "affects": "lưu trú"
  },
  {
   "risk": "Visa bị từ chối",
   "impact": "mất lệ phí 2,59 triệu + phí VFS; 6 tháng không nộp lại",
   "mitigation": "hồ sơ đúng checklist chính thức; không dùng dịch vụ 'chứng minh tài chính'",
   "affects": "visa (ngoài trần)"
  },
  {
   "risk": "Lá thu lệch ±1 tuần so với mức điển hình",
   "impact": "điểm 'đẹp đúng dịp' có thể chưa đỏ hoặc đã rụng",
   "mitigation": "xem dự báo tenki.jp / Weathernews 3–4 tuần trước; giữ thứ tự Hokuriku trước, Kyoto sau",
   "affects": "trải nghiệm"
  },
  {
   "risk": "Tỷ giá JPY tăng",
   "impact": "+10% tỷ giá ≈ +6% tổng (phần JPY ~60%)",
   "mitigation": "đổi dần; dùng thẻ phí thấp; tỷ giá chỉnh được trong mô phỏng",
   "affects": "mọi khoản JPY"
  },
  {
   "risk": "Lịch tàu / bão / đóng đường (Hakusan White Road đóng sau 10/11; Noto sau động đất)",
   "impact": "phải đổi lịch, thêm vé",
   "mitigation": "không xếp điểm theo mùa vào ngày cuối; dự phòng 10%",
   "affects": "di chuyển, tham quan"
  },
  {
   "risk": "Ốm / mất đồ",
   "impact": "viện phí ở Nhật rất cao",
   "mitigation": "mua bảo hiểm vùng 'Toàn cầu' (Nhật thường không thuộc gói Châu Á)",
   "affects": "bảo hiểm"
  }
 ],
 "optimizations": [
  "Ở Osaka, đi Kyoto trong ngày: tiết kiệm ~6.000¥/người/đêm so với Kyoto đầu tháng 11.",
  "Đi 2 người, ở chung phòng: business hotel giảm ~40–50%/người so với ở một mình.",
  "Mua vé suốt Kyoto/Osaka ⇄ Kanazawa thay vì hai vé rời; tàu thường Kanazawa ⇄ Fukui.",
  "Ăn sáng konbini, trưa set meal chuỗi (Yayoiken, Sukiya), tối một bữa đặc sản — ~2.700–4.500¥/ngày.",
  "eSIM 10 GB thay vì không giới hạn; thẻ phí ngoại tệ thấp; đổi ít tiền mặt (chênh lệch ~7%).",
  "Điểm lá thu miễn phí: Arashiyama, Higashiyama, Minoh, công viên ở Kanazawa / Fukui."
 ],
 "flight_notes": [
  "Đầu tháng 11/2027 chưa mở bán (kiểm tra 4/11/2026: Google Flights 'too far in the future', Booking.com không có chuyến) — giá là ƯỚC TÍNH từ báo giá thực cùng mùa 25/11–02/12/2026 và báo giá đặt sớm 09–10/2027.",
  "Giá mỗi người, khứ hồi, phổ thông, đã gồm thuế/phí sân bay (kể cả thuế xuất cảnh Nhật 3.000¥) và 1 kiện ký gửi mỗi chiều. Chọn 'chỉ xách tay' trong mô phỏng để trừ 1,36 triệu (2 kiện Vietjet 20kg).",
  "Vietjet Eco không gồm ký gửi: mua 20kg trong 24h sau khi đặt 680.000đ/chặng, sau đó 820.000đ, tại sân bay 1.360.000đ. Deluxe đắt hơn Eco + 2 kiện ~1,2 triệu nhưng đổi vé miễn phí — có lợi khi phải chờ kết quả visa.",
  "Vietnam Airlines / JAL / ANA bay thẳng đặt sát ~20–24 triệu; đặt sớm 9–11 tháng VN chỉ ~14,7–17,5 triệu → đặt sớm tiết kiệm nhiều nhất ở hãng truyền thống.",
  "Đặt 4 vé cùng lúc VN có thể nhảy hạng giá (+2,5 triệu/người); Vietjet gần như không đổi.",
  "Traveloka (403), Trip.com (432), Skyscanner (captcha) chặn truy cập tự động — không có báo giá từ các trang này; nguồn chính là Booking.com + Google Flights + trang hãng."
 ],
 "flight_history": [
  "Excel cũ (Golden Week 23/4–5/5/2026): VNA SGN→KIX bay thẳng một chiều 6.073.000; KIX→SGN 8.312.000 → khứ hồi ~14,4 triệu.",
  "Vietjet SGN→HND Deluxe chiều đi 2.889.000–3.189.000 nhưng chiều về sau Golden Week 8.517.000–10.707.000 (gấp ~3 lần).",
  "Quá cảnh qua HAN (VNA) chiều đi 4.352.000–5.036.000 — rẻ nhất nhưng thêm 3–6 giờ."
 ],
 "flight_seasonality": [
  "Cuối tháng 11/2026 (25/11–02/12), Google Flights đánh giá giá SGN–Osaka là 'typical': 'The least expensive flights for similar trips to Osaka usually cost between ₫8,200,000–12,500,000'; mức rẻ nhất lúc xem 11.542.666 'is typical'.",
  "Cùng ngày, SGN–Tokyo: tìm kiếm HND 'usually cost between ₫9,500,000–13,000,000' (11.988.000 typical); tìm kiếm NRT ₫9,500,000–12,500,000 (10.274.000 typical).",
  "Off-peak 13–20/01/2027 SGN–Osaka: khoảng điển hình chỉ ₫6,900,000–8,500,000 nhưng giá hiện tại 11.157.306 bị đánh giá 'high' → mùa thu (tháng 11) có mức điển hình cao hơn tháng 1 khoảng 20–50%.",
  "08–15/09/2027 SGN–Osaka: khoảng điển hình ₫10,000,000–14,000,000; giá hiện tại 9.892.344 'low'. VN bay thẳng đặt trước ~10 tháng chỉ 14,73 triệu.",
  "Đầu tháng 11/2027 chưa mở bán (04/11/2026): Google báo 'too far in the future' từ 06/10/2027; Booking không có chuyến cho 27/10–03/11 và 03–10/11/2027 nhưng có cho 20–27/10/2027.",
  "Đặt sớm tạo khác biệt lớn với hãng truyền thống: VN bay thẳng SGN–KIX khứ hồi ~17,5 triệu cho tháng 10/2027 (đặt trước ~11 tháng) và 14,73 triệu cho 09/2027, so với ~24 triệu cho 25/11/2026 (đặt trước 3 tuần).",
  "Giá Vietjet trên OTA thay đổi theo phút: SGN–NRT khứ hồi Eco 14.719.561 (23:52) → 13.891.904 (00:11) cùng chuyến, cùng ngày.",
  "Đặt nhiều khách làm giá VN nhảy hạng: SGN–KIX khứ hồi 23.951.793/người (1 khách) → 26.482.651/người (4 khách); Vietjet Eco gần như không đổi (13.982.604 → 13.926.342/người)."
 ],
 "open_jaw_note": "Open-jaw (vào HND, ra KIX) tránh quay đầu nhưng phải cộng chặng Tokyo → Kanazawa (~15.000¥ Shinkansen) và giá vé multi-city; xem Scenario D trong bảng.",
 "direct_vs_transit": "Quá cảnh rẻ hơn nhưng thêm nhiều giờ bay, phí ăn khi quá cảnh và rủi ro visa quá cảnh (Đài Loan đổi sân bay, Hong Kong ra khỏi khu quá cảnh)."
};
