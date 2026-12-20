/**
 * Public exports for Vendiac Solid's 189 commerce objects registry and runtime builders.
 */
export {
  OBJECT_REGISTRY,
  OBJECT_REGISTRY_MAP,
  REGISTERED_OBJECT_NAMES,
  LIQUID_OBJECT_NAMES,
  VENDIAC_OBJECT_NAMES,
  OBJECT_CATEGORIES,
  getObjectSchema,
  isValidObjectProperty,
  suggestObjectProperty,
  type ObjectOrigin,
  type ObjectKind,
  type ObjectSchemaEntry,
} from "./registry.js";
export { buildExtendedObjectsScope, type ExtendedScopeInputs } from "./scope.js";
export { buildForloop, buildTablerowloop, buildPaginate } from "./theme-sections.js";
export { buildProduct, buildVariant, buildCollection } from "./catalog.js";
export { buildCart, buildLineItem, buildOrder, buildCheckout, buildGiftCard } from "./cart-checkout.js";
export { buildCustomer, buildAddress, buildCompany } from "./customer-orders.js";
export { buildPromptPay, buildPromptPayQr, buildBundle, buildReviews, buildReviewSummary } from "./vendiac-native.js";
