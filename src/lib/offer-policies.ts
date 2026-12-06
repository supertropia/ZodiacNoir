// Envío y devoluciones de los productos digitales, para los datos estructurados (schema.org) que lee Google.
// Todos los productos son PDF o libros digitales: se entregan al instante, sin costo de envío, y según los
// Términos del sitio las compras no son reembolsables salvo error o lo que exija la ley.

// Países a los que se declara la entrega. Se puede ampliar sumando códigos de 2 letras.
const COUNTRIES = [
  "AR", "BO", "BR", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GT", "HN", "MX", "NI", "PA", "PY", "PE", "PR", "UY", "VE",
  "US", "ES",
];

export const DIGITAL_SHIPPING_DETAILS = {
  "@type": "OfferShippingDetails",
  shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "USD" },
  shippingDestination: COUNTRIES.map((addressCountry) => ({ "@type": "DefinedRegion", addressCountry })),
  deliveryTime: {
    "@type": "ShippingDeliveryTime",
    handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
    transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
  },
};

export const DIGITAL_RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: COUNTRIES,
  returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
};
