# -*- coding: utf-8 -*-
"""
USER-SUPPLIED DATA (secondary source, wins over curated enrichment).
Same shape as tools/curated_enrichment.py: USER[collection_id][saved_name] = dict(...)
Use it to record corrections or confirmations given by the owner, e.g.:

USER = {
  "kyoto": {
    "Azalea Hill": dict(flag=None, conf="High", desc="Confirmed by owner on 2026-xx-xx: ..."),
  }
}
Allowed keys: cat, area, area_ja, desc, hl, season, visit, station, hub, transport, tags, featured, conf, flag, name_ja,
              expect_pref, expect_city, confirmed.  Identity fields (coordinates, URL, official names) still come from Google Maps.
  confirmed  câu xác nhận của chủ dự án (kèm ngày). Khi có: verification_status = "Verified from User Input",
             confidence = High; câu này đứng đầu verification_notes. Các flag khác (ví dụ giờ mở chưa xác minh) vẫn giữ.
"""
OK_2026_11_04 = "Chủ dự án xác nhận ngày 2026-11-04: đúng là nơi định đi."

USER = {
  "kyoto": {
    "Higashiyama Ward": dict(
        confirmed="Chủ dự án xác nhận ngày 2026-11-04: muốn đi dạo, xem nhà cổ và phố xá trong quận — đây là một điểm tham quan, không chỉ là tham chiếu khu vực.",
        flag="Mục khu vực (quận) — marker đặt ở tâm quận; đi bộ theo các con phố cổ.",
        desc="Đi dạo khu phố cổ Higashiyama: nhà gỗ machiya, dốc đá Sannenzaka / Ninenzaka, Ishibe-koji, Hanamikoji và Gion — chính các con phố là điểm tham quan.",
        hl=["Sannenzaka / Ninenzaka", "Ishibe-koji", "Hanamikoji (Gion)", "Yasaka Pagoda (Hokan-ji)", "Kiyomizu-dera, Kodai-ji, Yasaka Shrine nằm trên đường"],
        visit="Nửa ngày – cả ngày (đi bộ)", tags=["area", "historic", "walk"]),
    "Azalea Hill": dict(confirmed=OK_2026_11_04, flag=None),
    "Kobogataki Falls": dict(confirmed=OK_2026_11_04, flag=None),
    "Sabanji": dict(confirmed=OK_2026_11_04),
    "Japanime Art Gallery": dict(confirmed=OK_2026_11_04),
    "CHAMPION -チャンピオン- 京都本店": dict(confirmed=OK_2026_11_04),
  },
  "osaka-nara": {
    "Todai-ji Temple": dict(confirmed="Chủ dự án xác nhận ngày 2026-11-04: đúng là nơi định đi (mục 東大寺本坊 trong khuôn viên Todai-ji)."),
  },
}
