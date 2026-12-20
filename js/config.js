/* ================================================================
   CONFIG — paste your Supabase project values here (Settings → API)
   Base URL only: https://<ref>.supabase.co  (no /rest/v1/, no slash)
   Leave empty to run local-only (per-browser data, no sync).
================================================================ */
const SUPABASE_URL      = "https://ishkhnwybmwxlkhcifao.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_RI8xE2gjDXr1LcZ4a_aq6g_mXF9Z2Iz";

const HORIZONS = {
  immediate:{label:"Immediate (next 90 days)",   dot:"#f97316"},
  short:    {label:"Short-term (within 1 year)", dot:"#6d4aff"},
  long:     {label:"Long-term (within 5 years)", dot:"#0ea5e9"}
};
// Categories treated as transfers (money moved, not spent): excluded from
// spending totals and budgets. Log what the cash buys as normal expenses.
const TRANSFER_CATS = ["Pocket money"];
