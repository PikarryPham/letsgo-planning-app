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
              expect_pref, expect_city.  Identity fields (coordinates, URL, official names) still come from Google Maps.
"""
USER = {}
