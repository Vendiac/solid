/**
 * Extended root scope builder that wires all 189 commerce objects (140 Liquid + 49 Vendiac-native)
 * into Vendiac Solid's renderer scope with real computed properties and zero stubs.
 */
import { asArr, asBool, asNum, asObj, asStr } from "./helpers.js";
import {
  buildClosest,
  buildCollection,
  buildOptionWithValue,
  buildProduct,
  buildProductOption,
  buildProductOptionValue,
  buildQuantityPriceBreak,
  buildQuantityRule,
  buildRecommendations,
  buildStoreAvailability,
  buildSwatch,
  buildTaxonomyCategory,
  buildUnitPriceMeasurement,
  buildVariant,
} from "./catalog.js";
import {
  buildCart,
  buildCheckout,
  buildContentForAdditionalCheckoutButtons,
  buildCustomerPaymentMethod,
  buildDiscount,
  buildDiscountAllocation,
  buildDiscountApplication,
  buildFulfillment,
  buildGiftCard,
  buildInstructions,
  buildLineItem,
  buildMoney,
  buildOrder,
  buildParentRelationship,
  buildPendingPaymentInstructionInput,
  buildRecipient,
  buildShippingMethod,
  buildStoreCreditAccount,
  buildTaxLine,
  buildTransaction,
  buildTransactionPaymentDetails,
} from "./cart-checkout.js";
import {
  buildAddress,
  buildCompany,
  buildCompanyAddress,
  buildCompanyLocation,
  buildCustomer,
  buildUser,
} from "./customer-orders.js";
import {
  buildBrand,
  buildBrandColor,
  buildBrandColors,
  buildContentForHeader,
  buildContentForIndex,
  buildContentForLayout,
  buildCountry,
  buildCountryOptionTags,
  buildCurrency,
  buildLocalization,
  buildLocation,
  buildMarket,
  buildPolicy,
  buildPoweredByLink,
  buildShop,
  buildShopLocale,
} from "./store-localization.js";
import {
  buildArticle,
  buildBlog,
  buildColor,
  buildColorScheme,
  buildComment,
  buildExternalVideo,
  buildFilter,
  buildFilterValue,
  buildFilterValueDisplay,
  buildFocalPoint,
  buildFont,
  buildGenericFile,
  buildImage,
  buildImagePresentation,
  buildLink,
  buildLinklist,
  buildMeasurement,
  buildMedia,
  buildMetafield,
  buildMetaobjectDefinition,
  buildMetaobjectSystem,
  buildModel,
  buildModelSource,
  buildPredictiveSearch,
  buildPredictiveSearchResources,
  buildRating,
  buildSearch,
  buildSortOption,
  buildVideo,
  buildVideoSource,
} from "./content-media.js";
import {
  buildApp,
  buildForloop,
  buildForm,
  buildFormErrors,
  buildGroup,
  buildPaginate,
  buildPart,
  buildRobots,
  buildRule,
  buildScript,
  buildScripts,
  buildSellingPlan,
  buildSellingPlanAllocation,
  buildSellingPlanAllocationPriceAdjustment,
  buildSellingPlanCheckoutCharge,
  buildSellingPlanGroup,
  buildSellingPlanGroupOption,
  buildSellingPlanOption,
  buildSellingPlanPriceAdjustment,
  buildSitemap,
  buildTablerowloop,
  buildUserAgent,
} from "./theme-sections.js";
import {
  buildAnnouncement,
  buildAppBlock,
  buildBackInStock,
  buildBankAccount,
  buildBundle,
  buildBundleComponent,
  buildBundles,
  buildConsent,
  buildCoupon,
  buildDeliveryEstimate,
  buildDigitalDownload,
  buildExchangeRates,
  buildFaq,
  buildFlashSale,
  buildInstallmentPlan,
  buildLineOfficialAccount,
  buildLoyaltyAccount,
  buildLoyaltyTier,
  buildMarketPrice,
  buildPaymentMethod,
  buildPickupPoint,
  buildPreorder,
  buildPromptPay,
  buildPromptPayQr,
  buildQuestion,
  buildReferral,
  buildRefund,
  buildReturnRequest,
  buildReview,
  buildReviews,
  buildReviewSummary,
  buildReward,
  buildSeo,
  buildShipment,
  buildShippingZone,
  buildSizeChart,
  buildSocialLinks,
  buildStoreHours,
  buildTaxInvoice,
  buildTrackingEvent,
  buildWalletPayment,
  buildWishlist,
  buildWishlistItem,
} from "./vendiac-native.js";

export interface ExtendedScopeInputs {
  rawContext: Record<string, unknown>;
  storeObj: Record<string, unknown>;
  rawShop: Record<string, unknown>;
  shopMetafields: Record<string, unknown>;
  shopMetaobjects: Record<string, unknown>;
  locale: string;
  currency: string;
  baseScope: Record<string, unknown>;
}

export function buildExtendedObjectsScope(input: ExtendedScopeInputs): Record<string, unknown> {
  const { rawContext, storeObj, rawShop, shopMetafields, shopMetaobjects, locale, currency, baseScope } = input;
  const request = asObj(baseScope.request) ?? {};
  const query = asObj(request.query) ?? {};
  const selectedVariantId = query.variant !== undefined ? String(query.variant) : undefined;
  const nowMs = typeof rawContext.now === "number" ? rawContext.now : undefined;

  // Enrich core objects while preserving existing baseScope compatibility
  const shop = buildShop(rawShop, shopMetafields, shopMetaobjects);
  const product = baseScope.product ? buildProduct(baseScope.product, selectedVariantId) : null;
  const products = asArr(baseScope.products).map((p) => buildProduct(p, selectedVariantId));
  const collection = baseScope.collection ? buildCollection(baseScope.collection) : null;
  const collections = asArr(baseScope.collections).map((c) => buildCollection(c));
  const cart = buildCart(baseScope.cart, currency);
  const customer = baseScope.customer ? buildCustomer(baseScope.customer, currency) : null;
  const localization = buildLocalization(rawContext.localization, locale, asStr(shop.country), currency);
  const markets = asArr(rawContext.markets).map(buildMarket);
  const recommendations = buildRecommendations(rawContext.recommendations);
  const search = buildSearch(rawContext.search);
  const blog = baseScope.blog ? buildBlog(baseScope.blog) : null;
  const article = baseScope.article ? buildArticle(baseScope.article) : null;
  const articles = asArr(baseScope.articles).map(buildArticle);

  const rawBlogs = asObj(baseScope.blogs) ?? {};
  const blogs: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawBlogs)) blogs[k] = buildBlog(v);

  const rawLinklists = asObj(baseScope.linklists) ?? {};
  const linklists: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawLinklists)) linklists[k] = buildLinklist(v);

  const rawAllProducts = asObj(baseScope.all_products) ?? {};
  const allProducts: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawAllProducts)) allProducts[k] = buildProduct(v, selectedVariantId);

  const pageObj = asObj(baseScope.page) ?? {};
  const shopUrl = asStr(shop.url, asStr(storeObj.url, asStr(request.origin)));
  const reqPath = asStr(request.path, "/");
  const canonicalUrl = asStr(rawContext.canonical_url, shopUrl ? `${shopUrl.replace(/\/+$/, "")}${reqPath.startsWith("/") ? reqPath : "/" + reqPath}` : reqPath);
  const pageTitle = asStr(rawContext.page_title, asStr(pageObj.title, asStr(product?.title, asStr(collection?.title, asStr(shop.name)))));
  const pageDescription = asStr(rawContext.page_description, asStr(pageObj.description, asStr(product?.description, asStr(shop.description))));
  const pageImage = rawContext.page_image ? buildImage(rawContext.page_image) : (product?.featured_image ? buildImage(product.featured_image) : null);
  const handle = asStr(rawContext.handle, asStr(product?.handle, asStr(collection?.handle, asStr(pageObj.handle, asStr(article?.handle)))));

  const brand = rawContext.brand ? buildBrand(rawContext.brand, asStr(shop.name)) : (asObj(shop.brand) ?? buildBrand(null, asStr(shop.name)));
  const brandColors = rawContext.brand_colors ? buildBrandColors(rawContext.brand_colors) : (asObj(brand.colors) ?? buildBrandColors(null));
  const brandColor = rawContext.brand_color ? buildBrandColor(rawContext.brand_color) : buildBrandColor("#111111");

  const variant = rawContext.variant
    ? buildVariant(rawContext.variant, asStr(product?.handle), selectedVariantId)
    : (asObj(product?.selected_or_first_available_variant) ?? null);
  const lineItem = rawContext.line_item
    ? buildLineItem(rawContext.line_item)
    : (asArr(cart.items)[0] ?? null);
  const order = rawContext.order
    ? buildOrder(rawContext.order)
    : (asArr(customer?.orders)[0] ?? null);
  const checkout = rawContext.checkout ? buildCheckout(rawContext.checkout, currency) : null;

  const additionalCheckoutEnabled = asBool(rawContext.additional_checkout_buttons, false);
  const exchangeRates = buildExchangeRates(rawContext.exchange_rates ?? storeObj.exchange_rates ?? rawShop.exchange_rates, currency);
  const promptpay = buildPromptPay(rawContext.promptpay);
  const reviews = buildReviews(rawContext.reviews);
  const paymentMethods = asArr(rawContext.payment_methods).map(buildPaymentMethod);
  const bundles = buildBundles(rawContext.bundles);
  const bundle = rawContext.bundle
    ? buildBundle(rawContext.bundle)
    : (asArr(bundles.values)[0] ?? null);

  const extended: Record<string, unknown> = {
    ...baseScope,
    // Upgraded core objects
    shop,
    product,
    products,
    collection,
    collections,
    all_products: allProducts,
    cart,
    customer,
    localization,
    markets,
    recommendations,
    search,
    blog,
    blogs,
    article,
    articles,
    linklists,
    // Store & brand (Liquid)
    brand,
    brand_color: brandColor,
    brand_colors: brandColors,
    policy: rawContext.policy ? buildPolicy(rawContext.policy) : null,
    location: rawContext.location ? buildLocation(rawContext.location) : null,
    images: asObj(rawContext.images) ?? {},
    // Page, layout & request (Liquid)
    canonical_url: canonicalUrl,
    content_for_header: buildContentForHeader(rawContext.content_for_header, asStr(shop.name), canonicalUrl),
    content_for_index: buildContentForIndex(rawContext.content_for_index),
    content_for_layout: buildContentForLayout(rawContext.content_for_layout),
    handle,
    page_description: pageDescription,
    page_image: pageImage,
    page_title: pageTitle,
    powered_by_link: buildPoweredByLink(rawContext.powered_by_link),
    self: asObj(rawContext.self) ?? { id: asStr(shop.id), type: "shop", handle, title: pageTitle },
    // Catalog (Liquid)
    variant,
    product_option: rawContext.product_option ? buildProductOption(rawContext.product_option) : null,
    product_option_value: rawContext.product_option_value ? buildProductOptionValue(rawContext.product_option_value) : null,
    option_with_value: rawContext.option_with_value ? buildOptionWithValue(rawContext.option_with_value) : null,
    swatch: rawContext.swatch ? buildSwatch(rawContext.swatch) : null,
    taxonomy_category: rawContext.taxonomy_category ? buildTaxonomyCategory(rawContext.taxonomy_category) : null,
    quantity_rule: rawContext.quantity_rule ? buildQuantityRule(rawContext.quantity_rule) : buildQuantityRule(null),
    quantity_price_break: rawContext.quantity_price_break ? buildQuantityPriceBreak(rawContext.quantity_price_break) : null,
    unit_price_measurement: rawContext.unit_price_measurement ? buildUnitPriceMeasurement(rawContext.unit_price_measurement) : null,
    closest: buildClosest(rawContext.closest, { product, collection, article, blog, page: pageObj }),
    store_availability: rawContext.store_availability ? buildStoreAvailability(rawContext.store_availability) : null,
    // Media, files, fonts, colors (Liquid)
    image: rawContext.image ? buildImage(rawContext.image) : pageImage,
    image_presentation: rawContext.image_presentation ? buildImagePresentation(rawContext.image_presentation) : buildImagePresentation(null),
    media: rawContext.media ? buildMedia(rawContext.media) : null,
    video: rawContext.video ? buildVideo(rawContext.video) : null,
    video_source: rawContext.video_source ? buildVideoSource(rawContext.video_source) : null,
    external_video: rawContext.external_video ? buildExternalVideo(rawContext.external_video) : null,
    model: rawContext.model ? buildModel(rawContext.model) : null,
    model_source: rawContext.model_source ? buildModelSource(rawContext.model_source) : null,
    generic_file: rawContext.generic_file ? buildGenericFile(rawContext.generic_file) : null,
    focal_point: rawContext.focal_point ? buildFocalPoint(rawContext.focal_point) : buildFocalPoint(null),
    font: rawContext.font ? buildFont(rawContext.font) : buildFont(null),
    color: rawContext.color ? buildColor(rawContext.color) : buildColor("#111111"),
    color_scheme: rawContext.color_scheme ? buildColorScheme(rawContext.color_scheme) : buildColorScheme(null),
    color_scheme_group: asObj(rawContext.color_scheme_group) ?? {},
    url: asStr(rawContext.url, canonicalUrl),
    // Cart, checkout, orders, payments (Liquid)
    line_item: lineItem,
    instructions: rawContext.instructions ? buildInstructions(rawContext.instructions) : buildInstructions(null),
    parent_relationship: rawContext.parent_relationship ? buildParentRelationship(rawContext.parent_relationship) : null,
    checkout,
    order,
    fulfillment: rawContext.fulfillment ? buildFulfillment(rawContext.fulfillment) : null,
    shipping_method: rawContext.shipping_method ? buildShippingMethod(rawContext.shipping_method) : null,
    tax_line: rawContext.tax_line ? buildTaxLine(rawContext.tax_line) : null,
    transaction: rawContext.transaction ? buildTransaction(rawContext.transaction) : null,
    transaction_payment_details: rawContext.transaction_payment_details ? buildTransactionPaymentDetails(rawContext.transaction_payment_details) : null,
    pending_payment_instruction_input: rawContext.pending_payment_instruction_input ? buildPendingPaymentInstructionInput(rawContext.pending_payment_instruction_input) : null,
    discount: rawContext.discount ? buildDiscount(rawContext.discount) : null,
    discount_allocation: rawContext.discount_allocation ? buildDiscountAllocation(rawContext.discount_allocation) : null,
    discount_application: rawContext.discount_application ? buildDiscountApplication(rawContext.discount_application) : null,
    money: rawContext.money !== undefined ? buildMoney(rawContext.money, currency) : buildMoney(0, currency),
    additional_checkout_buttons: additionalCheckoutEnabled,
    content_for_additional_checkout_buttons: buildContentForAdditionalCheckoutButtons(additionalCheckoutEnabled, rawContext.content_for_additional_checkout_buttons),
    customer_payment_method: rawContext.customer_payment_method ? buildCustomerPaymentMethod(rawContext.customer_payment_method) : null,
    gift_card: rawContext.gift_card ? buildGiftCard(rawContext.gift_card, currency) : null,
    recipient: rawContext.recipient ? buildRecipient(rawContext.recipient) : null,
    store_credit_account: rawContext.store_credit_account ? buildStoreCreditAccount(rawContext.store_credit_account, currency) : null,
    // Customer & B2B (Liquid)
    address: rawContext.address ? buildAddress(rawContext.address) : (asObj(customer?.default_address) ?? null),
    company: rawContext.company ? buildCompany(rawContext.company) : (asObj(customer?.current_company) ?? null),
    company_address: rawContext.company_address ? buildCompanyAddress(rawContext.company_address) : null,
    company_location: rawContext.company_location ? buildCompanyLocation(rawContext.company_location) : (asObj(customer?.current_location) ?? null),
    user: rawContext.user ? buildUser(rawContext.user) : null,
    // Localization (Liquid)
    country: rawContext.country ? buildCountry(rawContext.country) : (asObj(localization.country) ?? buildCountry(null)),
    currency: rawContext.currency ? buildCurrency(rawContext.currency) : buildCurrency(currency),
    market: rawContext.market ? buildMarket(rawContext.market) : (asObj(localization.market) ?? markets[0] ?? null),
    shop_locale: rawContext.shop_locale ? buildShopLocale(rawContext.shop_locale) : (asObj(localization.language) ?? buildShopLocale(locale)),
    country_option_tags: buildCountryOptionTags(rawContext.country_option_tags ?? localization.available_countries),
    all_country_option_tags: buildCountryOptionTags(rawContext.all_country_option_tags),
    // Content & navigation (Liquid)
    comment: rawContext.comment ? buildComment(rawContext.comment) : null,
    link: rawContext.link ? buildLink(rawContext.link) : null,
    linklist: rawContext.linklist ? buildLinklist(rawContext.linklist) : null,
    // Search & filtering (Liquid)
    filter: rawContext.filter ? buildFilter(rawContext.filter) : null,
    filter_value: rawContext.filter_value ? buildFilterValue(rawContext.filter_value) : null,
    filter_value_display: rawContext.filter_value_display ? buildFilterValueDisplay(rawContext.filter_value_display) : null,
    predictive_search: buildPredictiveSearch(rawContext.predictive_search),
    predictive_search_resources: buildPredictiveSearchResources(rawContext.predictive_search_resources ?? asObj(rawContext.predictive_search)?.resources),
    sort_option: rawContext.sort_option ? buildSortOption(rawContext.sort_option) : null,
    current_tags: asArr(rawContext.current_tags ?? (collection ? collection.current_tags : undefined)),
    // Metafields & metaobjects (Liquid)
    metafield: rawContext.metafield ? buildMetafield(rawContext.metafield) : null,
    metafield_namespace: asObj(rawContext.metafield_namespace) ?? {},
    metaobject: asObj(rawContext.metaobject) ?? null,
    metaobject_definition: rawContext.metaobject_definition ? buildMetaobjectDefinition(rawContext.metaobject_definition) : null,
    metaobject_system: rawContext.metaobject_system ? buildMetaobjectSystem(rawContext.metaobject_system) : null,
    measurement: rawContext.measurement ? buildMeasurement(rawContext.measurement) : null,
    rating: rawContext.rating ? buildRating(rawContext.rating) : null,
    // Selling plans (Liquid)
    selling_plan: rawContext.selling_plan ? buildSellingPlan(rawContext.selling_plan) : null,
    selling_plan_allocation: rawContext.selling_plan_allocation ? buildSellingPlanAllocation(rawContext.selling_plan_allocation) : null,
    selling_plan_allocation_price_adjustment: rawContext.selling_plan_allocation_price_adjustment ? buildSellingPlanAllocationPriceAdjustment(rawContext.selling_plan_allocation_price_adjustment) : null,
    selling_plan_checkout_charge: rawContext.selling_plan_checkout_charge ? buildSellingPlanCheckoutCharge(rawContext.selling_plan_checkout_charge) : null,
    selling_plan_group: rawContext.selling_plan_group ? buildSellingPlanGroup(rawContext.selling_plan_group) : null,
    selling_plan_group_option: rawContext.selling_plan_group_option ? buildSellingPlanGroupOption(rawContext.selling_plan_group_option) : null,
    selling_plan_option: rawContext.selling_plan_option ? buildSellingPlanOption(rawContext.selling_plan_option) : null,
    selling_plan_price_adjustment: rawContext.selling_plan_price_adjustment ? buildSellingPlanPriceAdjustment(rawContext.selling_plan_price_adjustment) : null,
    // Sections, apps, forms, loops, pagination (Liquid)
    app: rawContext.app ? buildApp(rawContext.app) : null,
    form: rawContext.form ? buildForm(rawContext.form) : baseScope.form,
    form_errors: rawContext.form_errors ? buildFormErrors(rawContext.form_errors) : null,
    forloop: rawContext.forloop ? buildForloop(asNum(asObj(rawContext.forloop)?.index0, 0), asNum(asObj(rawContext.forloop)?.length, 1)) : null,
    tablerowloop: rawContext.tablerowloop ? buildTablerowloop(rawContext.tablerowloop) : null,
    paginate: rawContext.paginate ? buildPaginate(rawContext.paginate) : baseScope.paginate,
    part: rawContext.part ? buildPart(rawContext.part) : null,
    // SEO files & scripts (Liquid)
    robots: buildRobots(rawContext.robots),
    group: rawContext.group ? buildGroup(rawContext.group) : null,
    rule: rawContext.rule ? buildRule(rawContext.rule) : null,
    sitemap: rawContext.sitemap ? buildSitemap(rawContext.sitemap) : buildSitemap(null),
    user_agent: rawContext.user_agent ? buildUserAgent(rawContext.user_agent) : buildUserAgent(null),
    script: rawContext.script ? buildScript(rawContext.script) : null,
    scripts: buildScripts(rawContext.scripts),
    // Vendiac-native commerce objects (46 new + store, products, markets above = 49)
    promptpay,
    promptpay_qr: rawContext.promptpay_qr ? buildPromptPayQr(rawContext.promptpay_qr, asStr(promptpay.payload), asNum(promptpay.amount)) : promptpay.qr,
    payment_methods: paymentMethods,
    payment_method: rawContext.payment_method ? buildPaymentMethod(rawContext.payment_method) : (paymentMethods[0] ?? null),
    bank_account: rawContext.bank_account ? buildBankAccount(rawContext.bank_account) : null,
    wallet_payment: rawContext.wallet_payment ? buildWalletPayment(rawContext.wallet_payment) : null,
    installment_plan: rawContext.installment_plan ? buildInstallmentPlan(rawContext.installment_plan, currency) : null,
    tax_invoice: rawContext.tax_invoice ? buildTaxInvoice(rawContext.tax_invoice) : null,
    exchange_rates: exchangeRates,
    market_price: rawContext.market_price ? buildMarketPrice(rawContext.market_price, currency, exchangeRates) : null,
    bundle,
    bundles,
    bundle_component: rawContext.bundle_component ? buildBundleComponent(rawContext.bundle_component) : null,
    wishlist: buildWishlist(rawContext.wishlist),
    wishlist_item: rawContext.wishlist_item ? buildWishlistItem(rawContext.wishlist_item) : null,
    review: rawContext.review ? buildReview(rawContext.review) : (asArr(reviews.items)[0] ?? null),
    reviews,
    review_summary: rawContext.review_summary ? buildReviewSummary(rawContext.review_summary, asArr(reviews.items) as Record<string, unknown>[]) : reviews.summary,
    question: rawContext.question ? buildQuestion(rawContext.question) : null,
    loyalty_account: rawContext.loyalty_account ? buildLoyaltyAccount(rawContext.loyalty_account) : null,
    loyalty_tier: rawContext.loyalty_tier ? buildLoyaltyTier(rawContext.loyalty_tier) : null,
    reward: rawContext.reward ? buildReward(rawContext.reward) : null,
    referral: rawContext.referral ? buildReferral(rawContext.referral) : null,
    coupon: rawContext.coupon ? buildCoupon(rawContext.coupon) : null,
    flash_sale: rawContext.flash_sale ? buildFlashSale(rawContext.flash_sale, nowMs) : null,
    preorder: rawContext.preorder ? buildPreorder(rawContext.preorder) : null,
    back_in_stock: rawContext.back_in_stock ? buildBackInStock(rawContext.back_in_stock) : null,
    digital_download: rawContext.digital_download ? buildDigitalDownload(rawContext.digital_download) : null,
    shipment: rawContext.shipment ? buildShipment(rawContext.shipment) : null,
    tracking_event: rawContext.tracking_event ? buildTrackingEvent(rawContext.tracking_event) : null,
    return_request: rawContext.return_request ? buildReturnRequest(rawContext.return_request) : null,
    refund: rawContext.refund ? buildRefund(rawContext.refund, currency) : null,
    pickup_point: rawContext.pickup_point ? buildPickupPoint(rawContext.pickup_point) : null,
    delivery_estimate: rawContext.delivery_estimate ? buildDeliveryEstimate(rawContext.delivery_estimate) : null,
    shipping_zone: rawContext.shipping_zone ? buildShippingZone(rawContext.shipping_zone) : null,
    breadcrumbs: asArr(rawContext.breadcrumbs).map(buildLink),
    seo: buildSeo(rawContext.seo, {
      title: pageTitle,
      description: pageDescription,
      canonical: canonicalUrl,
      ogImage: asStr(asObj(pageImage)?.src),
    }),
    social_links: buildSocialLinks(rawContext.social_links),
    announcement: rawContext.announcement ? buildAnnouncement(rawContext.announcement, nowMs) : null,
    consent: buildConsent(rawContext.consent),
    size_chart: rawContext.size_chart ? buildSizeChart(rawContext.size_chart) : null,
    faq: rawContext.faq ? buildFaq(rawContext.faq) : null,
    store_hours: rawContext.store_hours ? buildStoreHours(rawContext.store_hours) : null,
    recently_viewed: asArr(rawContext.recently_viewed).map((p) => buildProduct(p, selectedVariantId)),
    app_block: rawContext.app_block ? buildAppBlock(rawContext.app_block) : null,
    line_official_account: rawContext.line_official_account ? buildLineOfficialAccount(rawContext.line_official_account) : null,
  };

  return extended;
}
