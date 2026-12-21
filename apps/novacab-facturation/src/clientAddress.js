const pick = (...values) => values.find(value => value !== undefined && value !== null && String(value).trim() !== '') ?? '';

export function normalizeClientAddress(data = {}, legal = {}) {
  const address = pick(data.adresse, data.adresseSiege, data.address, legal.head_office, legal.address);
  const addressExtra = pick(data.complementAdresse, data.address_extra, data.addressExtra, legal.address_extra);
  const postalCode = pick(data.codePostal, data.postal_code, legal.postal_code);
  const city = pick(data.ville, data.city, legal.city);
  const country = pick(data.pays, data.country, legal.country, 'France');
  return {
    adresse: String(address), address: String(address),
    adresseSiege: String(pick(data.adresseSiege, data.adresse, data.address, legal.head_office, legal.address)),
    complementAdresse: String(addressExtra), address_extra: String(addressExtra),
    codePostal: String(postalCode), postal_code: String(postalCode),
    ville: String(city), city: String(city), pays: String(country), country: String(country),
  };
}
