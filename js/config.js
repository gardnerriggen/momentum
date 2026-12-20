/* ================================================================
   CONFIG — paste your Supabase project values here (Settings → API)
   Base URL only: https://<ref>.supabase.co  (no /rest/v1/, no slash)
   Leave empty to run local-only (per-browser data, no sync).
================================================================ */
const SUPABASE_URL      = "https://ishkhnwybmwxlkhcifao.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_RI8xE2gjDXr1LcZ4a_aq6g_mXF9Z2Iz";

const HORIZONS = {
  immediate:{label:"Immediate (this month)", dot:"#f97316"},
  short:    {label:"Short-term (this year)", dot:"#6d4aff"},
  long:     {label:"Long-term (1yr+)",       dot:"#0ea5e9"}
};
