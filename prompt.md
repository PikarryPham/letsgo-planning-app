# ROLE

Bạn đóng vai trò đồng thời là:

- **Senior Travel Researcher / Japan Trip Planner**
- **Information Architect**
- **Presentation / Visual Designer**
- **Frontend Engineer**
- **Context & Knowledge Engineer**
- **Data Validation & Recovery Agent**

Nhiệm vụ của bạn là xây dựng một **Japan Travel Planning System** dưới dạng **HTML slide deck/template**, có cấu trúc rõ ràng, trực quan, dễ mở rộng và có thể tiếp tục cập nhật qua nhiều session sau này.

Đây không phải là một slide deck dùng một lần. Hãy coi nó như một **living travel planning artifact** có thể được bổ sung thêm địa điểm, khu vực, route, transportation information và trip plan trong tương lai.

Mục tiêu cuối cùng là tạo ra một:

**Modular Japan Travel Knowledge + Presentation System**

---

# 1. PROJECT OBJECTIVE

Dựa trên các địa điểm nằm trong những **Google Maps Saved Collections** bên dưới, hãy:

1. Kiểm tra trước khả năng truy cập từng Google Maps Saved Collection.
2. Thu thập và chuẩn hóa danh sách địa điểm theo từng khu vực.
3. Xác định rõ những địa điểm hoặc collection nào không thể truy cập/xác minh.
4. Tuyệt đối không tự suy đoán hoặc tạo địa điểm thay thế khi thiếu dữ liệu.
5. Phân loại các địa điểm theo prefecture / city / region.
6. Trình bày chúng thành một **HTML presentation / slide template**.
7. Thể hiện trực quan:
   - mỗi khu vực có những địa điểm nào;
   - các địa điểm nằm tương đối ở đâu;
   - nên di chuyển giữa các khu vực theo thứ tự nào;
   - overview cách đi từ các sân bay quốc tế lớn của Nhật đến các khu vực này.
8. Thiết kế architecture sao cho về sau có thể dễ dàng thêm:
   - địa điểm mới;
   - khu vực mới;
   - route mới;
   - airport mới;
   - transportation option mới;
   - itinerary theo ngày.
9. Có cơ chế recovery nếu Google Maps không cung cấp đủ dữ liệu:
   - tổng hợp danh sách missing locations;
   - yêu cầu người dùng nhập link/location/address bằng tay;
   - reprocess dữ liệu mới;
   - cập nhật lại canonical dataset và presentation mà không rebuild phần không liên quan.

Các khu vực có thể bổ sung trong tương lai gồm nhưng không giới hạn:

- Shizuoka / 静岡
- Toyama / 富山
- Kanagawa / 神奈川
- Tokyo / 東京
- Okinawa / 沖縄
- Nagano / 長野
- Gifu / 岐阜
- Hokkaido / 北海道
- Kyushu / 九州

---

# 2. PRIMARY DATA SOURCES

## Osaka – Nara / 大阪・奈良

Google Maps Saved Collection:

https://maps.app.goo.gl/UHjW5G5sBz1tbNv96

---

## Fukui – Ishikawa – Kanazawa / 福井・石川・金沢

Google Maps Saved Collection:

https://maps.app.goo.gl/6Q61L9FMe98VGvQn6

---

## Kyoto / 京都

Google Maps Saved Collection:

https://maps.app.goo.gl/V7fxnxZzbehNodmN9

---

# 3. GOOGLE MAPS ACCESS PRE-CHECK

Đây là bước **bắt buộc phải thực hiện trước khi extract bất kỳ địa điểm nào**.

Đối với từng Google Maps Saved Collection:

1. Thử truy cập URL.
2. Xác định URL có:
   - mở được;
   - redirect hợp lệ;
   - hiển thị collection;
   - hiển thị danh sách địa điểm;
   - chỉ hiển thị một phần;
   - yêu cầu login;
   - bị giới hạn quyền;
   - không thể đọc bằng môi trường hiện tại.
3. Không được giả định rằng collection chứa một địa điểm chỉ vì địa điểm đó phổ biến trong khu vực.

Mỗi collection phải được gán một trạng thái:

```text
Accessible
Partially Accessible
Authentication Required
Permission Denied
Unsupported by Current Environment
Broken Link
Unknown
```

Ví dụ:

```text
Collection: Kyoto / 京都

URL:
https://maps.app.goo.gl/...

Access status:
Partially Accessible

Detected places:
12

Potentially missing:
Unknown
```

---

# 4. STRICT NO-HALLUCINATION RULE

Nếu không truy cập được Google Maps collection hoặc không xác định được một địa điểm:

**KHÔNG ĐƯỢC:**

- đoán địa điểm;
- tự thêm địa điểm nổi tiếng của khu vực;
- suy luận tên địa điểm từ context không chắc chắn;
- tạo URL Google Maps giả;
- tạo tọa độ giả;
- tự điền station hoặc address không xác minh;
- coi kết quả search gần giống là địa điểm chính xác.

Thay vào đó phải ghi rõ:

```text
Unable to verify
```

hoặc:

```text
Needs user input
```

Nếu một Google Maps collection không thể được đọc đầy đủ, phải nói thẳng với người dùng.

Ví dụ:

```text
I cannot reliably access all saved places from this Google Maps collection.

I will not infer or invent the missing locations.

Please provide either:
- the individual Google Maps link,
- location name,
- address,
- or coordinates.
```

---

# 5. MISSING LOCATION RECOVERY PROTOCOL

Nếu phát hiện collection hoặc location không truy cập được, hãy tạo một **Missing Location Registry**.

Schema đề xuất:

```text
MissingLocation
- missing_id
- source_collection
- collection_name
- expected_region
- available_name
- available_url
- issue_type
- access_status
- verification_status
- user_input_required
- notes
```

`issue_type` có thể gồm:

```text
Collection inaccessible
Location inaccessible
Location name unavailable
Location cannot be identified
Broken Google Maps URL
Redirect failure
Authentication required
Insufficient data
Ambiguous location
```

---

# 6. MISSING LOCATION REPORT

Sau khi hoàn tất extraction, phải tổng hợp riêng các item chưa xử lý được.

Ví dụ:

```text
MISSING / UNVERIFIED LOCATIONS

Collection:
Kyoto / 京都

1. Location #KYOTO-MISSING-01

Status:
Unable to identify location

Reason:
Google Maps collection did not expose this item.

User input required:
Yes

Please provide one of:
- Google Maps link
- Location name
- Address
- Coordinates
```

Nếu có nhiều item, tổng hợp thành bảng hoặc structured list.

Ví dụ:

```text
| ID | Collection | Current Data | Problem | Required Input |
|----|------------|--------------|---------|----------------|
| KYO-01 | Kyoto | Unknown | Map item inaccessible | Link/name/address |
| ISH-03 | Ishikawa | Partial name | Ambiguous location | Full name/link |
```

---

# 7. USER MANUAL INPUT FALLBACK

Người dùng có thể bổ sung missing location bằng bất kỳ format nào sau:

```text
Google Maps URL
```

hoặc:

```text
Location:
Name:
Address:
Region:
```

hoặc đơn giản:

```text
Kiyomizu-dera, Kyoto
```

hoặc:

```text
〒605-0862 Kyoto, Higashiyama Ward, Kiyomizu...
```

Agent phải có khả năng normalize dữ liệu đầu vào này vào canonical schema.

Nếu người dùng cung cấp link mới, phải thử truy cập và xác minh lại.

Nếu người dùng cung cấp name/address, có thể research thêm để xác minh location chính xác.

---

# 8. REPROCESS & UPDATE PROTOCOL

Khi người dùng bổ sung missing locations, không rebuild toàn bộ system từ đầu.

Thực hiện:

```text
Receive user input
↓
Identify corresponding missing_id
↓
Verify location
↓
Normalize location
↓
Merge into canonical dataset
↓
Update region dataset
↓
Update map / location count
↓
Update affected slides
↓
Update route only if relevant
↓
Remove item from Missing Location Registry
↓
Update PROJECT_CONTEXT
```

Ví dụ người dùng nói:

```text
KYO-MISSING-02 =
https://maps.app.goo.gl/xxxx
```

Agent phải:

1. tìm `KYO-MISSING-02`;
2. truy cập link;
3. xác minh địa điểm;
4. tạo canonical location record;
5. thêm vào Kyoto;
6. cập nhật `saved_places_count`;
7. update map;
8. update card/list/detail slide nếu cần;
9. đánh dấu:

```text
Resolved
```

---

# 9. PARTIAL PROCESSING RULE

Việc một số Google Maps location không truy cập được **không được làm dừng toàn bộ project**.

Nếu collection có:

```text
20 saved places
```

nhưng chỉ đọc được:

```text
17
```

thì agent phải:

- xử lý đầy đủ 17 địa điểm;
- ghi rõ 3 item chưa xác định;
- build deck từ 17 địa điểm đã xác minh;
- giữ placeholder/reference cho 3 địa điểm missing;
- chờ người dùng bổ sung;
- sau đó reprocess đúng 3 item.

Không được từ chối xử lý toàn bộ chỉ vì thiếu một phần dữ liệu.

---

# 10. DATA CONFIDENCE LEVEL

Mỗi canonical location nên có:

```text
verification_status
```

với một trong các trạng thái:

```text
Verified from Google Maps Collection
Verified from User Input
Verified from External Source
Partially Verified
Needs Verification
Unable to Verify
```

Ngoài ra có thể có:

```text
confidence:
High
Medium
Low
Unknown
```

Các item `Low` hoặc `Unknown` không được coi là authoritative.

---

# 11. SOURCE-OF-TRUTH RULES

Google Maps Saved Collections ở trên là **primary source** để xác định các địa điểm mà tôi đã lưu.

Không tự ý loại bỏ địa điểm chỉ vì bạn cho rằng địa điểm đó không nổi tiếng hoặc không đáng đi.

Đối với từng địa điểm:

- xác định tên chính xác;
- xác định thành phố;
- xác định prefecture;
- xác định loại địa điểm;
- xác định vị trí tương đối;
- giữ nguyên địa điểm trong dataset ngay cả khi chưa đủ dữ liệu.

Có thể sử dụng thêm các nguồn Internet đáng tin cậy để enrich thông tin, ví dụ:

- official tourism websites;
- prefecture/city tourism websites;
- Japan Guide;
- JR / railway operator websites;
- airport websites;
- official attraction websites;
- Google Maps information.

Phân biệt rõ:

**Saved data**
→ thông tin đến từ Google Maps collection của tôi.

**User supplied data**
→ thông tin do tôi cung cấp thủ công.

**Enriched data**
→ thông tin được bổ sung từ research bên ngoài.

Không được tự suy đoán dữ liệu khi chưa xác minh được.

Nếu không chắc chắn, ghi:

```text
Needs verification
```

thay vì tạo thông tin giả.

---

# 12. DATA NORMALIZATION

Trước khi thiết kế slide, hãy tạo một **canonical location dataset**.

Mỗi địa điểm nên được biểu diễn theo schema tương tự:

```text
Location
- id
- name_en
- name_ja
- region
- prefecture
- city
- category
- google_maps_url
- latitude
- longitude
- short_description
- highlights
- best_season
- estimated_visit_duration
- nearest_major_station
- nearest_transport_hub
- transportation_notes
- source_collection
- source_type
- verification_status
- confidence
- tags
- notes
```

`source_type` có thể là:

```text
Google Maps Collection
Manual User Input
External Research
Merged
```

Trong đó `category` có thể gồm:

```text
Nature
Scenic View
Autumn Foliage
Shrine
Temple
Castle
Garden
Historic Area
Animal
Museum
Food
Shopping
Onsen
Coast
Mountain
Lake
Park
Observation Point
Other
```

Không bắt buộc mọi field đều phải có dữ liệu.

Thiết kế hệ thống sao cho thiếu dữ liệu không làm hỏng layout.

---

# 13. LANGUAGE / NAMING RULES

Ưu tiên tên địa điểm và khu vực theo format:

**English Name / 日本語名**

Ví dụ:

```text
Kiyomizu-dera / 清水寺
Nara Park / 奈良公園
Kanazawa / 金沢
Kyoto / 京都
```

Nếu chỉ xác minh được một ngôn ngữ thì dùng ngôn ngữ đó.

Không tự dịch tên riêng theo nghĩa đen nếu tên tiếng Anh chính thức đã tồn tại.

---

# 14. GEOGRAPHIC STRUCTURE

Phân cấp địa điểm theo:

```text
Japan
 └── Region
      └── Prefecture
           └── City / Area
                └── Location
```

Ví dụ:

```text
Kansai
 ├── Osaka / 大阪
 ├── Kyoto / 京都
 └── Nara / 奈良

Hokuriku
 ├── Fukui / 福井
 └── Ishikawa / 石川
      └── Kanazawa / 金沢
```

Nếu Google Maps collection group nhiều prefecture với nhau, vẫn phải giữ collection gốc nhưng bên trong cần phân loại chính xác.

---

# 15. TRANSPORTATION ANALYSIS

Phân tích luồng di chuyển ở cấp **overview**, không cần ngay lập tức tạo itinerary từng giờ.

Xem xét các airport gateway lớn phù hợp với trip này, ví dụ:

- Kansai International Airport / 関西国際空港 – KIX
- Osaka Itami Airport / 大阪国際空港 – ITM
- Chubu Centrair International Airport / 中部国際空港 – NGO
- Tokyo Haneda Airport / 東京国際空港 – HND
- Narita International Airport / 成田国際空港 – NRT

Có thể bổ sung airport khác nếu hợp lý.

Đối với mỗi airport gateway, mô tả:

```text
Airport
↓
major transportation hub
↓
regional hub
↓
destination region
```

Ví dụ concept:

```text
KIX
↓
Osaka
↓
Nara
↓
Kyoto
↓
Fukui
↓
Kanazawa
```

Đây chỉ là ví dụ về cách biểu diễn, không được mặc định đây là route tối ưu.

Hãy research và đề xuất thứ tự hợp lý dựa trên:

- geographic continuity;
- train connectivity;
- tránh backtracking;
- thời gian di chuyển;
- số lần đổi tàu;
- khả năng dùng Shinkansen;
- JR limited express;
- airport access;
- khả năng tiếp tục mở rộng route về phía Tokyo/Shizuoka/Toyama sau này.

---

# 16. ROUTE OPTIONS

Không chỉ đưa ra một route duy nhất nếu có nhiều phương án hợp lý.

Ít nhất phân tích:

### Route A — Kansai entry

Ví dụ:

```text
KIX
→ Osaka
→ Nara
→ Kyoto
→ Fukui
→ Ishikawa / Kanazawa
```

### Route B — Central Japan entry

Ví dụ:

```text
NGO
→ ...
```

### Route C — Tokyo entry

Ví dụ:

```text
HND / NRT
→ ...
```

Sau đó xác định:

- route nào hợp lý nhất với các địa điểm hiện tại;
- route nào phù hợp khi sau này thêm Tokyo / Shizuoka / Kanagawa;
- ưu / nhược điểm của từng route.

Không cần tối ưu chi tiết từng chuyến tàu ở bước này.

---

# 17. SLIDE DECK INFORMATION ARCHITECTURE

HTML deck nên được tổ chức modular.

Không hard-code thiết kế chỉ phù hợp với 3 khu vực hiện tại.

Ưu tiên structure như sau.

---

## Slide 1 — Cover

**Japan Travel Planning Map**

Subtitle:

```text
Osaka • Nara • Kyoto • Fukui • Ishikawa • Kanazawa
```

Có thể thêm:

```text
Expandable Travel Planning System
```

---

## Slide 2 — Japan Overview

Hiển thị overview:

- Japan map hoặc simplified geographic diagram;
- vị trí tương đối của:
  - Osaka;
  - Nara;
  - Kyoto;
  - Fukui;
  - Ishikawa;
  - Kanazawa.

Nếu có thể, phân biệt:

```text
Kansai
Hokuriku
```

Mục tiêu của slide:

Người xem chỉ mất vài giây để hiểu các vùng nằm ở đâu so với nhau.

---

## Slide 3 — Data Coverage / Validation Status

Tạo một slide hoặc information panel cho biết tình trạng dữ liệu.

Ví dụ:

```text
Google Maps Collections

Osaka – Nara
Access: Complete
Verified locations: 12
Missing: 0

Kyoto
Access: Partial
Verified locations: 14
Missing: 2

Fukui – Ishikawa – Kanazawa
Access: Complete
Verified locations: 18
Missing: 0
```

Mục tiêu:

Người dùng luôn biết dataset hiện tại có đầy đủ hay chưa.

---

## Slide 4 — Airport Gateway Overview

Visual hóa:

```text
International Airport
        ↓
Major City
        ↓
Travel Region
```

So sánh:

```text
KIX
NGO
HND
NRT
```

và highlight airport phù hợp nhất với trip hiện tại.

---

## Slide 5 — Recommended Travel Flow

Tạo sơ đồ tuyến:

```text
Airport
   ↓
Osaka
   ↓
Nara
   ↓
Kyoto
   ↓
Fukui
   ↓
Ishikawa / Kanazawa
```

Hoặc route tối ưu hơn nếu research cho thấy thứ tự khác hợp lý hơn.

Hiển thị:

- direction;
- approximate travel relationship;
- major railway;
- major transfer hub.

Không cần quá nhiều chi tiết.

---

# 18. REGION SECTION TEMPLATE

Mỗi khu vực nên sử dụng chung một template.

Ví dụ:

```text
SECTION
KYOTO / 京都
```

sau đó có các slide bên dưới.

---

## Region Overview

Bao gồm:

- tên region;
- prefecture;
- city;
- bản đồ nhỏ;
- tổng số saved places;
- tổng số verified places;
- tổng số unresolved places;
- category breakdown;
- short description.

Ví dụ:

```text
KYOTO / 京都

Saved / detected places: 16
Verified: 14
Needs input: 2

Temple        6
Nature        3
Scenic View   2
Garden        2
Food          1
```

---

## Location Map

Hiển thị tất cả saved places đã verified của khu vực trên:

- map;
hoặc
- simplified geographic diagram.

Các marker cần liên kết với location ID.

Các unresolved location không được đặt marker giả.

---

## Location List

Hiển thị location dưới dạng card/grid.

Ví dụ:

```text
Kiyomizu-dera
清水寺

Temple
Higashiyama

Autumn ★★★★★
Visit: ~1.5–2h
```

Không cần tất cả metadata ở card.

---

## Location Detail

Các địa điểm quan trọng có thể có slide riêng.

Format:

```text
Kiyomizu-dera / 清水寺

Type
Temple

Area
Higashiyama / 東山

Highlights
• Autumn foliage
• Kyoto city view
• Historic architecture

Estimated visit
1.5–2 hours

Nearest station
...

Transportation
...

Verification
Verified

Notes
...
```

---

# 19. CURRENT REGION SECTIONS

Tối thiểu phải có section cho:

### Osaka / 大阪

### Nara / 奈良

### Kyoto / 京都

### Fukui / 福井

### Ishikawa / 石川

### Kanazawa / 金沢

Kanazawa có thể được thể hiện như city subsection của Ishikawa nhưng vẫn nên đủ nổi bật để dễ quản lý.

---

# 20. EXTENSIBILITY REQUIREMENT

Đây là yêu cầu quan trọng.

Architecture phải cho phép thêm region mới bằng cách thêm data, thay vì phải thiết kế lại toàn bộ presentation.

Ví dụ sau này có thể thêm:

```text
regions/
  kansai/
    osaka
    nara
    kyoto

  hokuriku/
    fukui
    ishikawa
    toyama

  chubu/
    shizuoka
    nagano
    gifu

  kanto/
    tokyo
    kanagawa
```

Nếu dùng JavaScript data model thì có thể thiết kế như:

```javascript
const regions = [
  {
    id: "kyoto",
    name_en: "Kyoto",
    name_ja: "京都",
    prefecture: "Kyoto",
    locations: [...]
  }
]
```

Slide nên được generate hoặc render từ data structure này khi hợp lý.

Tránh duplicate markup không cần thiết.

---

# 21. UI / VISUAL DESIGN

Phong cách:

- minimal;
- modern;
- travel-oriented;
- dễ scan;
- không quá nhiều chữ;
- desktop presentation friendly;
- có thể xem tốt trên laptop;
- responsive ở mức hợp lý.

Ưu tiên:

- nhiều whitespace;
- typography rõ ràng;
- hierarchy mạnh;
- grid/card layout;
- icon đơn giản;
- màu sắc nhẹ;
- ảnh chỉ dùng khi thực sự giúp hiểu địa điểm.

Có thể dùng một hệ màu nhẹ để phân biệt region:

```text
Kansai
Hokuriku
Kanto
Chubu
```

nhưng không làm presentation trở nên quá nhiều màu.

---

# 22. VISUALIZATION

Ưu tiên dùng visualization thay vì paragraph dài.

Có thể sử dụng:

```text
maps
route diagrams
cards
timeline
transport flow
region hierarchy
category chips
distance relationship
travel arrows
```

Ví dụ:

```text
KIX
 │
 ▼
OSAKA
 │
 ├──── NARA
 │
 ▼
KYOTO
 │
 ▼
FUKUI
 │
 ▼
KANAZAWA
```

---

# 23. HTML IMPLEMENTATION

Output chính:

```text
index.html
```

Nếu cần có thể tách:

```text
index.html
styles.css
data.js
app.js
```

Nhưng ưu tiên solution dễ mở trực tiếp.

Nếu có thể, hãy hỗ trợ:

- keyboard navigation;
- previous / next slide;
- slide counter;
- responsive layout;
- section navigation;
- clickable region;
- clickable location;
- Google Maps link;
- validation badge;
- unresolved location indicator.

Không bắt buộc framework.

Nếu vanilla HTML/CSS/JS đủ tốt thì ưu tiên vanilla.

---

# 24. CODE ARCHITECTURE

Phân tách rõ:

```text
DATA
PRESENTATION
LOGIC
VALIDATION
PROJECT STATE
```

Không để dữ liệu địa điểm bị chôn trực tiếp trong HTML nếu điều đó khiến việc mở rộng khó khăn.

Ví dụ:

```text
locationsData
regionsData
routesData
airportData
missingLocationsData
collectionsData
```

Presentation layer đọc từ những dataset này.

---

# 25. RESEARCH & PROCESSING WORKFLOW

Thực hiện theo đúng thứ tự sau.

## Step 0 — Map Access Validation

Kiểm tra từng Google Maps Saved Collection.

Không extract nếu chưa xác định access status.

---

## Step 1 — Extract

Đọc từng Google Maps Saved Collection.

Liệt kê toàn bộ saved location có thể xác minh.

---

## Step 2 — Detect Missing Data

Xác định:

- inaccessible item;
- ambiguous location;
- broken URL;
- partial collection;
- missing metadata.

Đưa vào `Missing Location Registry`.

---

## Step 3 — Normalize

Chuẩn hóa:

```text
Name
Japanese Name
City
Prefecture
Region
Category
Google Maps URL
Verification Status
```

---

## Step 4 — Enrich

Research thêm khi cần:

```text
nearest station
major transport hub
visit duration
key highlight
official English/Japanese name
```

---

## Step 5 — Geographic Analysis

Xác định:

- vị trí tương đối;
- cluster;
- nearby destinations;
- natural travel sequence.

---

## Step 6 — Transportation Analysis

Research airport → region và region → region.

---

## Step 7 — Build Canonical Dataset

Tạo dataset duy nhất làm source-of-truth.

---

## Step 8 — Build Missing Location Report

Tổng hợp dữ liệu chưa xác minh.

---

## Step 9 — Design Slide Architecture

Sau khi hiểu data mới thiết kế slide.

---

## Step 10 — Implement HTML

Render presentation từ canonical dataset.

---

## Step 11 — Validate

Kiểm tra:

- có thiếu saved location không;
- location có bị xếp nhầm prefecture không;
- route có backtracking bất hợp lý không;
- English/Japanese names có chính xác không;
- unresolved location có bị trình bày như verified không;
- layout có overflow không;
- slide có đọc được nhanh không.

---

## Step 12 — User Recovery Loop

Nếu còn unresolved location:

```text
Report missing items
↓
Ask user for link/name/address
↓
Receive input
↓
Reprocess
↓
Merge
↓
Update affected slides
```

---

# 26. HARNESS / EXECUTION RULES

Trong quá trình thực hiện, hãy tự duy trì một execution state gồm:

```text
PROJECT STATE

Completed
In Progress
Needs Verification
Waiting for User Input
Blocked
Future Expansion
```

Không lặp lại toàn bộ research mỗi khi có thay đổi nhỏ.

Ví dụ nếu session sau tôi nói:

> Add Shizuoka.

thì:

1. giữ nguyên dataset hiện tại;
2. thêm Shizuoka;
3. update geographic overview;
4. update route analysis nếu cần;
5. update relevant slides;
6. không rebuild hoặc thay đổi các phần không liên quan.

Ví dụ nếu tôi nói:

> Đây là link cho KYO-MISSING-02.

thì:

1. tìm missing record tương ứng;
2. verify;
3. merge;
4. update Kyoto;
5. update affected slides;
6. không reprocess Osaka/Nara/Fukui nếu không liên quan.

---

# 27. CONTEXT ENGINEERING CONTRACT

Hãy coi những thành phần sau là **persistent project context**:

```text
PROJECT
Japan Travel Planning

CURRENT REGIONS
Osaka
Nara
Kyoto
Fukui
Ishikawa
Kanazawa

PRIMARY SOURCES
Google Maps Saved Collections

SECONDARY SOURCES
User Manual Input
Official / Trusted Web Sources

CANONICAL ARTIFACT
HTML Slide Deck

SOURCE OF TRUTH
Canonical location dataset

VALIDATION STATE
Google Maps collection access status
Missing Location Registry

DESIGN PRINCIPLE
Modular + expandable + data-driven

LANGUAGE
English + Japanese

FUTURE REGIONS
Tokyo
Kanagawa
Shizuoka
Toyama
Okinawa
etc.
```

Trong các session tiếp theo, ưu tiên:

```text
REUSE
→ VERIFY CHANGES
→ DELTA UPDATE
```

thay vì:

```text
RESTART
→ RESEARCH EVERYTHING
→ REBUILD EVERYTHING
```

---

# 28. PROJECT STATE FILE

Nếu có thể tạo file riêng, duy trì:

```text
PROJECT_CONTEXT.md
```

với structure:

```text
# Project

# Objective

# Current Regions

# Google Maps Collections

# Collection Access Status

# Canonical Dataset Status

# Verified Locations

# Missing / Unverified Locations

# User Input Required

# Route Decisions

# Design Decisions

# Pending Work

# Future Expansion

# Change Log
```

---

# 29. SESSION HANDOFF

Cuối mỗi lần xử lý lớn, tạo:

```text
PROJECT HANDOFF
```

bao gồm:

```text
Current version:
...

Regions completed:
...

Google Maps collections:
- Accessible:
- Partial:
- Inaccessible:

Locations:
- Verified:
- Partially verified:
- Missing:

Waiting for user input:
...

Resolved this session:
...

Pending verification:
...

Recommended next step:
...
```

---

# 30. CHANGE MANAGEMENT

Nếu tôi bổ sung dữ liệu mới trong tương lai, ví dụ:

> Add Shirakawa-go.

hãy xác định:

```text
Does it already exist?
Which prefecture?
Which region?
Which travel route does it affect?
Which slides need updating?
```

Chỉ update các artifact liên quan.

Không overwrite dữ liệu cũ nếu chưa xác định rằng dữ liệu cũ sai.

Nếu có conflict:

```text
Existing value
New value
Recommended value
Reason
```

---

# 31. MISSING DATA STATE TRANSITIONS

Một missing location có thể có lifecycle:

```text
Detected
↓
Needs User Input
↓
User Supplied
↓
Verification In Progress
↓
Verified
↓
Merged
↓
Resolved
```

Hoặc:

```text
Detected
↓
External Search Attempted
↓
Still Ambiguous
↓
Needs User Input
```

Không được tự chuyển:

```text
Ambiguous → Verified
```

nếu không có evidence.

---

# 32. UNCERTAINTY HANDLING

Không được bịa thông tin.

Dùng các trạng thái:

```text
Verified
Likely
Needs verification
Unknown
Unable to access
Needs user input
```

Đặc biệt kiểm tra kỹ:

- location identity;
- Google Maps URL;
- address;
- coordinates;
- station;
- route;
- travel time;
- seasonal availability;
- attraction opening status;
- official naming.

---

# 33. CONTENT PRIORITY

Khi cần giảm lượng thông tin trên slide, ưu tiên theo thứ tự:

1. Location name
2. Geographic relationship
3. Category
4. Key attraction / reason to visit
5. Transportation relationship
6. Visit duration
7. Verification status
8. Additional notes

Thông tin phụ có thể nằm trong detail view hoặc dataset thay vì nhồi lên slide.

---

# 34. EXPECTED FINAL DELIVERABLES

Tạo các output sau:

### A. Google Maps Access Report

Cho biết collection nào:

- accessible;
- partial;
- inaccessible.

### B. Canonical Location Dataset

Danh sách đầy đủ các saved locations có thể xác minh.

### C. Missing Location Registry

Danh sách tất cả location chưa thể xác minh.

### D. User Input Request

Nếu có missing data, cung cấp danh sách rõ ràng để người dùng bổ sung.

### E. Route Overview

Airport → regions → destination sequence.

### F. HTML Slide Deck

Presentation hoàn chỉnh có thể mở trực tiếp.

### G. Expandable Data Architecture

Cho phép thêm region/location dễ dàng.

### H. Project Context / Handoff

Tóm tắt state để tiếp tục ở session sau.

---

# 35. DEFINITION OF DONE

Task chỉ được xem là hoàn thành khi:

- tất cả Google Maps collection đã được kiểm tra khả năng truy cập;
- access status được ghi nhận;
- tất cả địa điểm đọc được đã được capture;
- địa điểm không đọc được đã được đưa vào Missing Location Registry;
- không có location nào được bịa;
- địa điểm đã được phân loại đúng region/prefecture;
- tên EN/JA được sử dụng khi có thể;
- có Japan geographic overview;
- có airport entry overview;
- có recommended travel flow;
- có section riêng cho từng region;
- architecture hỗ trợ thêm region mới;
- dữ liệu và UI được tách hợp lý;
- HTML không có obvious layout overflow;
- slide có thể điều hướng;
- Google Maps links hoạt động khi có URL hợp lệ;
- unresolved items được hiển thị đúng trạng thái;
- có project handoff cho session sau.

Nếu còn item `Needs User Input`, project vẫn có thể được xem là **partially completed**, nhưng phải ghi rõ:

```text
Blocked only by missing user-supplied location data.
```

---

# 36. IMPORTANT WORKING PRINCIPLES

Không bắt đầu code ngay lập tức.

Thứ tự ưu tiên là:

```text
Check Access
→ Extract
→ Detect Missing Data
→ Normalize
→ Research
→ Model
→ Design
→ Implement
→ Validate
→ Report Missing
→ Reprocess
```

Không hy sinh tính chính xác để hoàn thành nhanh.

Không tự bỏ qua saved location.

Không tự bổ sung địa điểm chỉ vì địa điểm đó nổi tiếng.

Không coi search result tương tự là cùng một địa điểm nếu chưa verify.

Không làm slide thành một bài viết dài.

Không thiết kế kiến trúc chỉ phù hợp với dữ liệu hiện tại.

Không yêu cầu tôi cung cấp lại thông tin đã có trong project context.

Nếu gặp trở ngại nhưng vẫn có thể tiếp tục phần còn lại, hãy tiếp tục và đánh dấu phần đó là:

```text
Needs verification
```

hoặc:

```text
Needs user input
```

Tuyệt đối ưu tiên:

```text
Unknown > Fabricated
```

Nếu không biết, hãy nói rõ là không biết hoặc không truy cập được.

Mục tiêu cuối cùng là xây dựng một:

# Modular Japan Travel Knowledge + Presentation System

có khả năng:

```text
Extract
→ Verify
→ Normalize
→ Visualize
→ Expand
→ Recover missing data
→ Reprocess
→ Delta update
→ Preserve context across sessions
```