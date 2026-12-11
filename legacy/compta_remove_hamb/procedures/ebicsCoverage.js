/** Règles de lecture du statut EBICS général, sans écriture dans Novacab. */
export const NOVACAB_EBICS_ACTIVE_STATUSES = new Set(["en_cours", "installe"]);

export function getNovacabEbicsStatus(client = {}) {
  return String(client?.administration?.tools?.ebics || "").trim().toLowerCase();
}

export function isNovacabEbicsActive(client = {}) {
  return NOVACAB_EBICS_ACTIVE_STATUSES.has(getNovacabEbicsStatus(client));
}

export function getActiveNovacabEbicsBanks(client = {}) {
  const banks = client?.administration?.tools?.ebicsBanks;
  if (!Array.isArray(banks)) return [];
  return banks.filter(bank => bank && bank.lifecycle !== "supprimee" && bank.active !== false && String(bank.banque || "").trim());
}
