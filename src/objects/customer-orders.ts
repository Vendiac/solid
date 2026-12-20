/**
 * Customer, address, B2B company, company_address, company_location, and user object builders.
 */
import { asArr, asBool, asNum, asObj, asStr, copyPlainSafe, formatAddressSummary } from "./helpers.js";
import { buildCustomerPaymentMethod, buildOrder, buildStoreCreditAccount } from "./cart-checkout.js";

export function buildAddress(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const first = asStr(o.first_name);
  const last = asStr(o.last_name);
  const name = asStr(o.name, [first, last].filter(Boolean).join(" "));
  const address1 = asStr(o.address1);
  const address2 = asStr(o.address2);
  const street = asStr(o.street, [address1, address2].filter(Boolean).join(", "));
  const out: Record<string, unknown> = {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    first_name: first,
    last_name: last,
    name,
    company: asStr(o.company),
    address1,
    address2,
    street,
    city: asStr(o.city),
    province: asStr(o.province),
    province_code: asStr(o.province_code),
    zip: asStr(o.zip),
    country: asStr(o.country),
    country_code: asStr(o.country_code),
    phone: asStr(o.phone),
    url: asStr(o.url),
  };
  out.summary = asStr(o.summary, formatAddressSummary(out));
  return out;
}

export function buildCompanyAddress(raw: unknown): Record<string, unknown> {
  const base = buildAddress(raw);
  const o = asObj(raw) ?? {};
  return {
    ...base,
    recipient: asStr(o.recipient, asStr(base.name)),
    attention: asStr(o.attention),
  };
}

export function buildCompanyLocation(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    external_id: asStr(o.external_id),
    company: o.company ?? null,
    billing_address: o.billing_address ? buildCompanyAddress(o.billing_address) : null,
    shipping_address: o.shipping_address ? buildCompanyAddress(o.shipping_address) : null,
    current: asBool(o.current, false),
    tax_exemptions: asArr(o.tax_exemptions),
    tax_registration_id: asStr(o.tax_registration_id),
    url_to_set_as_current: asStr(o.url_to_set_as_current),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildCompany(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const locations = asArr(o.available_locations).map(buildCompanyLocation);
  return {
    ...copyPlainSafe(o),
    id: asStr(o.id),
    name: asStr(o.name),
    external_id: asStr(o.external_id),
    available_locations: locations,
    available_locations_count: asNum(o.available_locations_count, locations.length),
    metafields: asObj(o.metafields) ?? {},
  };
}

export function buildUser(raw: unknown): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const first = asStr(o.first_name);
  const last = asStr(o.last_name);
  return {
    ...copyPlainSafe(o),
    account_owner: asBool(o.account_owner, false),
    bio: asStr(o.bio),
    email: asStr(o.email),
    first_name: first,
    last_name: last,
    name: asStr(o.name, [first, last].filter(Boolean).join(" ")),
    homepage: asStr(o.homepage),
    image: o.image ?? null,
  };
}

export function buildCustomer(raw: unknown, defaultCurrency = "USD"): Record<string, unknown> {
  const o = asObj(raw) ?? {};
  const first = asStr(o.first_name);
  const last = asStr(o.last_name);
  const name = asStr(o.name, [first, last].filter(Boolean).join(" "));
  const addresses = asArr(o.addresses).map(buildAddress);
  const defaultAddress = o.default_address ? buildAddress(o.default_address) : (addresses[0] ?? null);
  const orders = asArr(o.orders).map(buildOrder);
  const totalSpent =
    o.total_spent !== undefined
      ? asNum(o.total_spent)
      : orders.reduce((s, ord) => s + asNum(ord.total_price, 0), 0);
  const companyLocations = asArr(o.company_available_locations).map(buildCompanyLocation);
  const currentCompany = o.current_company ? buildCompany(o.current_company) : null;
  const currentLocation = o.current_location ? buildCompanyLocation(o.current_location) : (companyLocations[0] ?? null);
  return {
    ...copyPlainSafe(o),
    id: o.id ?? "",
    first_name: first,
    last_name: last,
    name,
    email: asStr(o.email),
    phone: asStr(o.phone),
    has_account: asBool(o.has_account, true),
    accepts_marketing: asBool(o.accepts_marketing, false),
    tax_exempt: asBool(o.tax_exempt, false),
    tags: asArr(o.tags),
    addresses,
    addresses_count: asNum(o.addresses_count, addresses.length),
    default_address: defaultAddress,
    orders,
    orders_count: asNum(o.orders_count, orders.length),
    last_order: o.last_order ? buildOrder(o.last_order) : (orders[0] ?? null),
    total_spent: totalSpent,
    b2b: asBool(o.b2b, Boolean(currentCompany)),
    current_company: currentCompany,
    current_location: currentLocation,
    company_available_locations: companyLocations,
    company_available_locations_count: asNum(o.company_available_locations_count, companyLocations.length),
    payment_methods: asArr(o.payment_methods).map(buildCustomerPaymentMethod),
    store_credit_account: o.store_credit_account ? buildStoreCreditAccount(o.store_credit_account, defaultCurrency) : null,
    metafields: asObj(o.metafields) ?? {},
  };
}
