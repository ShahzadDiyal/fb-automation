import { newId } from "./crypto";
import type { MarketplaceListing, MediaItem } from "./types";

/**
 * Marketplace listing tayyari: Facebook Marketplace ke liye koi official
 * API nahi hai, is liye software listing ka saara content tayyar kar
 * deta hai (title, price, description, location, images) aur user
 * copy karke khud lagata hai — ID safe rehti hai, automation ban ka
 * risk nahi hota.
 */

export type MarketplaceProduct = "sofa" | "wardrobe" | "custom";

export interface GenerateMarketplaceInput {
  product: MarketplaceProduct;
  customName?: string;
  count: number;
  price: number;
  imagesPerListing: number;
  locations: string[];
  media: MediaItem[];
  whatsapp: string;
  accounts?: { id: string; name: string }[];
}

const SOFA_TITLES = [
  "Brand New 3+2 Seater Sofa Set - Free Delivery in {location}",
  "Luxury Corner Sofa - Cash on Delivery - {location}",
  "Comfortable Fabric Sofa Set 3 Seater + 2 Seater - {location}",
  "Modern Sofa Suite for Living Room - Free UK Delivery",
  "Brand New Sofa Set - Inspect First Then Pay - {location}",
  "Elegant 3+2 Sofa Set - Doorstep Delivery in {location}",
  "Premium Quality Corner Sofa - Cash on Delivery Available",
  "Stylish Fabric Sofa - Free Delivery, Pay at Your Door",
];

const WARDROBE_TITLES = [
  "Brand New 3 Door Wardrobe with Mirror - Free Delivery in {location}",
  "Modern Sliding Door Wardrobe - Cash on Delivery - {location}",
  "Spacious 2 Door Wardrobe with Drawers - {location}",
  "Luxury Wardrobe with Mirror and Shelves - Free UK Delivery",
  "Brand New Wardrobe - Inspect First Then Pay - {location}",
  "Elegant 3 Door Wardrobe - Doorstep Delivery in {location}",
  "Premium Quality Wardrobe - Cash on Delivery Available",
  "Stylish Bedroom Wardrobe - Free Delivery, Pay at Your Door",
];

function description(product: MarketplaceProduct, name: string, price: number, location: string, whatsapp: string): string {
  const icon = product === "wardrobe" ? "🚪" : "🛋️";
  const lines = [
    `${icon} ${name} ✨`,
    "",
    `💷 Price: £${price} - Cash on Delivery`,
    "🚚 FREE delivery all over UK, Ireland and Scotland",
    "🏡 Inspect first at your doorstep, then pay - no advance payment",
    "",
    "✅ Brand new, premium quality",
    "✅ Comfortable and durable, made to last",
    "✅ Easy to clean, perfect for family living",
    "",
    `📍 Delivery available in ${location} and nearby areas`,
    whatsapp ? `📲 Order on WhatsApp: ${whatsapp}` : "📲 Message us to order",
    "",
    "Limited stock - order today and get it delivered to your home.",
  ];
  return lines.join("\n");
}

export function generateMarketplaceListings(input: GenerateMarketplaceInput): MarketplaceListing[] {
  const count = Math.max(1, Math.min(500, Math.floor(input.count) || 1));
  const imagesPer = Math.max(1, Math.min(10, Math.floor(input.imagesPerListing) || 1));
  const locations = input.locations.length ? input.locations : ["London"];
  const titles = input.product === "wardrobe" ? WARDROBE_TITLES : SOFA_TITLES;
  const baseName =
    input.product === "custom" && input.customName?.trim()
      ? input.customName.trim()
      : input.product === "wardrobe"
        ? "Brand New Wardrobe"
        : "Brand New Sofa Set";
  const now = new Date().toISOString();
  const listings: MarketplaceListing[] = [];

  for (let i = 0; i < count; i++) {
    const location = locations[i % locations.length];
    const title =
      input.product === "custom"
        ? `${baseName} - Free Delivery in ${location}`
        : titles[i % titles.length].replace("{location}", location);

    // Pehli image har listing ki alag (pool khatam ho to cycle),
    // baqi images random — har listing nayi lage.
    const imageIds: string[] = [];
    if (input.media.length) {
      const first = input.media[i % input.media.length];
      imageIds.push(first.id);
      const rest = input.media.filter((m) => m.id !== first.id);
      for (let k = 1; k < imagesPer && rest.length; k++) {
        const pick = rest.splice(Math.floor(Math.random() * rest.length), 1)[0];
        imageIds.push(pick.id);
      }
    }

    listings.push({
      id: newId("mpl"),
      title,
      price: input.price,
      description: description(input.product, baseName, input.price, location, input.whatsapp),
      location,
      condition: "New",
      category: input.product === "wardrobe" ? "Wardrobes" : "Sofas & Couches",
      imageIds,
      status: "pending",
      accountId: input.accounts?.length ? input.accounts[i % input.accounts.length].id : undefined,
      accountName: input.accounts?.length ? input.accounts[i % input.accounts.length].name : undefined,
      createdAt: now,
      doneAt: null,
    });
  }
  return listings;
}
