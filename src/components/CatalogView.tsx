import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  ShoppingBag,
  Search,
  X,
  Check,
  Sparkles,
  Tag,
  MessageCircle,
  Package,
  Film,
  Image as ImageIcon,
  ArrowLeft,
  ShieldCheck,
  Minus,
  Plus,
  Smartphone,
  Cpu,
  HardDrive,
  Info,
  Calendar,
  Bell,
  Crown,
  Headphones,
  Monitor,
  LayoutGrid,
  ShoppingCart,
  Home as HomeIcon,
  User as UserIcon,
  Share2,
  WifiOff,
  ArrowUpDown,
  ChevronRight,
  Coins,
} from "lucide-react";
import { CatalogProduct, SpecialOffer } from "../types/catalog";
import {
  subscribeCatalogProducts,
  orderOnWhatsApp,
  orderSpecialOfferOnWhatsApp,
  markCatalogAsSeen,
} from "../services/catalogService";
import { subscribeSpecialOffers } from "../services/specialOffersService";
import { resolveOfferProducts } from "../utils/specialOffers";
import { openDirectWhatsAppChat } from "../utils/whatsappOrder";
import {
  trackMissionActivity,
  fetchKingWallet,
  fetchCustomerOrders,
  type KingShopCoupon,
  type KingShopCustomerOrder,
} from "../services/kingShopFrontendService";
import { useAuth } from "../context/AuthContext";
import { useCart, type CartItem } from "../context/CartContext";
import {
  loadCachedProducts,
  saveCachedProducts,
  loadCachedSpecialOffers,
  saveCachedSpecialOffers,
} from "../utils/catalogCache";
import KingShopRewardsSection from "./KingShopRewardsSection";
import KingSpecialOffersCarousel from "./KingSpecialOffersCarousel";
import KingMobileTypesCarousel, {
  getMobileBrandKey,
  getMobileBrandLabel,
} from "./KingMobileTypesCarousel";
import SpecialOfferDetailsModal from "./SpecialOfferDetailsModal";
import KingShopCartView from "./KingShopCartView";
import KingShopCheckoutView from "./KingShopCheckoutView";
import KingShopProfileView from "./KingShopProfileView";
import KingShopSupportModal from "./KingShopSupportModal";
import WebCarouselsSection from "./WebCarouselsSection";
import WebCarouselPageView from "./WebCarouselPageView";
import type { WebCarouselPage, WebCarouselSystemState } from "../types/webCarousel";
import {
  WEB_CAROUSELS_UPDATED_EVENT,
  fetchPublicWebCarousels,
  getPublishedWebCarouselState,
} from "../utils/webCarouselStorage";
import {
  doesProductMatchShowcaseBrand,
  resolveLinkedShowcaseProduct,
  resolveShowcaseBrandName,
  resolveShowcaseOrderDestination,
} from "../utils/webCarousel";

type ShopTab = "home" | "rewards" | "cart" | "profile";
type SortOption = "newest" | "price_asc" | "price_desc" | "in_stock";

interface CatalogViewProps {
  isStandalone?: boolean;
  onBackToHome?: () => void;
  onOpenSecretAdminTrigger?: () => void;
}

export default function CatalogView({
  isStandalone = false,
  onBackToHome,
  onOpenSecretAdminTrigger,
}: CatalogViewProps) {
  const { user, openAuthModal } = useAuth();
  const {
    items: cartItems,
    totalItemsCount,
    addItem,
    clearCart,
    syncWithCatalog,
  } = useCart();

  // Shop Navigation State
  const [activeShopTab, setActiveShopTab] = useState<ShopTab>("home");
  const [checkoutState, setCheckoutState] = useState<{
    items: CartItem[];
    isCartCheckout: boolean;
  } | null>(null);

  // Live Catalog & Offers (hydrated safely from cache only until live snapshot arrives)
  const initialCache = useMemo(() => loadCachedProducts(), []);
  const initialOffersCache = useMemo(() => loadCachedSpecialOffers(), []);

  const [products, setProducts] = useState<CatalogProduct[]>(initialCache.items);
  const [isLoading, setIsLoading] = useState(initialCache.items.length === 0);
  const [usingCachedCatalog, setUsingCachedCatalog] = useState(
    initialCache.items.length > 0
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [specialOffers, setSpecialOffers] = useState<SpecialOffer[]>(initialOffersCache);
  const [isOffersLoading, setIsOffersLoading] = useState(initialOffersCache.length === 0);
  const [selectedOffer, setSelectedOffer] = useState<SpecialOffer | null>(null);
  const [returnOfferAfterProduct, setReturnOfferAfterProduct] =
    useState<SpecialOffer | null>(null);
  const [serverNowMs, setServerNowMs] = useState<number>(() => Date.now());
  const [rewardsRefreshTrigger, setRewardsRefreshTrigger] = useState(0);

  // Product Details State
  const [orderQty, setOrderQty] = useState<number>(1);
  const [mobilePaymentTab, setMobilePaymentTab] = useState<"cash" | "qist">("cash");
  const [activeMediaType, setActiveMediaType] = useState<"photo" | "video">("photo");
  const [activeMediaIndex, setActiveMediaIndex] = useState<number>(0);

  // Mobile Sub-Filters
  const [mobileBrandFilter, setMobileBrandFilter] = useState<string>("All");
  const [mobileConditionFilter, setMobileConditionFilter] = useState<"All" | "new" | "used">("All");
  const [mobilePtaFilter, setMobilePtaFilter] = useState<
    "All" | "official_pta_approved" | "non_pta"
  >("All");
  const [mobileStorageFilter, setMobileStorageFilter] = useState<string>("All");

  // Customer Data (Coupons + Real Orders)
  const [availableCoupons, setAvailableCoupons] = useState<KingShopCoupon[]>([]);
  const [customerOrders, setCustomerOrders] = useState<KingShopCustomerOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Overlays & Feedback
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [shopToast, setShopToast] = useState<string | null>(null);

  // Preserved Secret Admin 5-tap / Long-Press on Brand Logo
  const [logoTapCount, setLogoTapCount] = useState(0);
  const logoTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const productsSectionRef = useRef<HTMLDivElement | null>(null);

  // Web-Style Carousels & Dedicated Page State
  const [webCarouselState, setWebCarouselState] = useState<WebCarouselSystemState>(() =>
    getPublishedWebCarouselState()
  );
  const [activeWebCarouselPage, setActiveWebCarouselPage] = useState<WebCarouselPage | null>(null);
  const [returnShowcasePage, setReturnShowcasePage] = useState<WebCarouselPage | null>(null);
  const [showcaseCompanyFilter, setShowcaseCompanyFilter] = useState<{
    brand: string;
    excludeProductId: string;
  } | null>(null);
  const savedScrollBeforeWebPageRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setShopToast(msg);
    setTimeout(() => setShopToast(null), 2600);
  }, []);

  // Online/Offline detection
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Listen for login trigger from showcase page dropdown
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleAuthEvent = (e: Event) => {
      const custom = e as CustomEvent<string>;
      openAuthModal((custom.detail as "login" | "signup") || "login");
    };
    window.addEventListener("king-shop-open-auth", handleAuthEvent);
    return () => {
      window.removeEventListener("king-shop-open-auth", handleAuthEvent);
    };
  }, [openAuthModal]);

  // Secret Admin gesture preserved
  const handleCatalogLogoClick = () => {
    const next = logoTapCount + 1;
    if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
    if (next >= 5) {
      setLogoTapCount(0);
      if (onOpenSecretAdminTrigger) onOpenSecretAdminTrigger();
    } else {
      setLogoTapCount(next);
      logoTapTimerRef.current = setTimeout(() => {
        setLogoTapCount(0);
      }, 3000);
    }
  };

  const handleCatalogLogoTouchStart = () => {
    logoLongPressTimerRef.current = setTimeout(() => {
      if (onOpenSecretAdminTrigger) onOpenSecretAdminTrigger();
    }, 2000);
  };

  const handleCatalogLogoTouchEnd = () => {
    if (logoLongPressTimerRef.current) {
      clearTimeout(logoLongPressTimerRef.current);
    }
  };

  useEffect(() => {
    return () => {
      if (logoTapTimerRef.current) clearTimeout(logoTapTimerRef.current);
      if (logoLongPressTimerRef.current) clearTimeout(logoLongPressTimerRef.current);
    };
  }, []);

  // Subscribe to real-time published products from Firestore
  useEffect(() => {
    setIsLoading((prev) => (products.length === 0 ? true : prev));
    const unsubscribe = subscribeCatalogProducts(false, (list) => {
      setProducts(list);
      setUsingCachedCatalog(false);
      setIsLoading(false);
      saveCachedProducts(list);
      syncWithCatalog(list);
      setSelectedProduct((curr) =>
        curr ? list.find((p) => p.id === curr.id) || curr : null
      );
    });

    return () => unsubscribe();
  }, [syncWithCatalog]);

  // Subscribe to active special offers enforced by server time window
  useEffect(() => {
    setIsOffersLoading((prev) => (specialOffers.length === 0 ? true : prev));
    const unsubscribe = subscribeSpecialOffers(
      false,
      (list) => {
        setSpecialOffers(list);
        saveCachedSpecialOffers(list);
        setSelectedOffer((current) =>
          current ? list.find((o) => o.id === current.id) || null : null
        );
        setIsOffersLoading(false);
      },
      () => {
        setIsOffersLoading(false);
      },
      (nowMs) => {
        setServerNowMs(nowMs);
      }
    );

    return () => unsubscribe();
  }, []);

  // Load & live-sync Web-Style Carousels inside KING SHOP
  useEffect(() => {
    let cancelled = false;
    void fetchPublicWebCarousels().then((data) => {
      if (!cancelled) {
        setWebCarouselState(data);
        setActiveWebCarouselPage((curr) =>
          curr ? data.pages.find((p) => p.id === curr.id) || null : null
        );
      }
    });

    const handleLocalUpdate = () => {
      const next = getPublishedWebCarouselState();
      setWebCarouselState(next);
      setActiveWebCarouselPage((curr) =>
        curr ? next.pages.find((p) => p.id === curr.id) || null : null
      );
    };

    if (typeof window !== "undefined") {
      window.addEventListener(WEB_CAROUSELS_UPDATED_EVENT, handleLocalUpdate);
    }
    return () => {
      cancelled = true;
      if (typeof window !== "undefined") {
        window.removeEventListener(WEB_CAROUSELS_UPDATED_EVENT, handleLocalUpdate);
      }
    };
  }, []);

  // Automatically mark catalog as seen 2 seconds after opening CatalogView
  useEffect(() => {
    const timer = setTimeout(() => {
      markCatalogAsSeen();
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Load customer active vouchers + real orders when signed in
  const loadCustomerOrders = useCallback(async () => {
    if (!user) {
      setCustomerOrders([]);
      setOrdersError(null);
      return;
    }
    setIsLoadingOrders(true);
    setOrdersError(null);
    try {
      const res = await fetchCustomerOrders();
      setCustomerOrders(res.orders || []);
    } catch (err: any) {
      setOrdersError(err?.message || "Could not load your orders.");
    } finally {
      setIsLoadingOrders(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setAvailableCoupons([]);
      setCustomerOrders([]);
      return;
    }
    let cancelled = false;
    void fetchKingWallet()
      .then((wallet) => {
        if (!cancelled) {
          setAvailableCoupons((wallet.coupons || []).filter((c) => c.status === "active"));
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableCoupons([]);
      });
    void loadCustomerOrders();
    return () => {
      cancelled = true;
    };
  }, [user, rewardsRefreshTrigger, loadCustomerOrders]);

  // Close search modal on Escape
  const closeSearchModal = () => setIsSearchModalOpen(false);
  useEffect(() => {
    if (!isSearchModalOpen || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSearchModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSearchModalOpen]);

  // Android / Capacitor hardware back navigation inside KING SHOP
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleHardwareBack = () => {
      if (isSearchModalOpen) {
        setIsSearchModalOpen(false);
        return;
      }
      if (isSupportModalOpen) {
        setIsSupportModalOpen(false);
        return;
      }
      if (checkoutState) {
        setCheckoutState(null);
        return;
      }
      if (activeWebCarouselPage) {
        setActiveWebCarouselPage(null);
        const targetY = savedScrollBeforeWebPageRef.current || 0;
        requestAnimationFrame(() => window.scrollTo({ top: targetY, behavior: "auto" }));
        return;
      }
      if (selectedProduct) {
        setSelectedProduct(null);
        if (returnOfferAfterProduct) {
          setSelectedOffer(returnOfferAfterProduct);
          setReturnOfferAfterProduct(null);
        }
        return;
      }
      if (selectedOffer) {
        setSelectedOffer(null);
        setReturnOfferAfterProduct(null);
        return;
      }
      if (activeShopTab !== "home") {
        setActiveShopTab("home");
        return;
      }
      if (returnShowcasePage) {
        const targetShowcase = returnShowcasePage;
        setReturnShowcasePage(null);
        setShowcaseCompanyFilter(null);
        setSelectedCategory("All");
        setMobileBrandFilter("All");
        setActiveWebCarouselPage(targetShowcase);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (!isStandalone && onBackToHome) {
        onBackToHome();
      }
    };
    window.addEventListener("king-shop-back", handleHardwareBack);
    return () => window.removeEventListener("king-shop-back", handleHardwareBack);
  }, [
    isSearchModalOpen,
    isSupportModalOpen,
    checkoutState,
    activeWebCarouselPage,
    selectedProduct,
    returnOfferAfterProduct,
    selectedOffer,
    activeShopTab,
    returnShowcasePage,
    isStandalone,
    onBackToHome,
  ]);

  // Dynamic Categories from real Firestore catalog
  const categories = useMemo(
    () =>
      Array.from(
        new Set([
          "All",
          ...products
            .map((p) => (p.category || "").trim())
            .filter((cat) => Boolean(cat) && cat.toLowerCase() !== "all"),
        ])
      ),
    [products]
  );

  // Related Products for current selected product
  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products
      .filter(
        (item) =>
          item.id !== selectedProduct.id &&
          (item.category.toLowerCase() === selectedProduct.category.toLowerCase() ||
           (item.brand && selectedProduct.brand && item.brand.toLowerCase() === selectedProduct.brand.toLowerCase()))
      )
      .slice(0, 4);
  }, [products, selectedProduct]);

  // Available storages for Mobiles sub-filter
  const mobileStorages = useMemo(() => {
    const storages = products
      .filter((p) => (p.category || "").trim().toLowerCase() === "mobiles" && p.storage)
      .map((p) => String(p.storage).trim());
    return ["All", ...Array.from(new Set(storages))];
  }, [products]);

  // Filtered & Sorted real products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      const matchesSearch =
        !q ||
        product.id.toLowerCase().includes(q) ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        (product.brand && product.brand.toLowerCase().includes(q)) ||
        (product.model && product.model.toLowerCase().includes(q)) ||
        (product.storage && product.storage.toLowerCase().includes(q)) ||
        (product.color && product.color.toLowerCase().includes(q));

      const matchesCategory =
        selectedCategory === "All" ||
        (product.category || "").trim().toLowerCase() === selectedCategory.toLowerCase();

      if (!matchesSearch || !matchesCategory) return false;

      if (showcaseCompanyFilter) {
        if ((product.stock || 0) <= 0) return false;
        if (
          showcaseCompanyFilter.excludeProductId &&
          product.id === showcaseCompanyFilter.excludeProductId
        ) {
          return false;
        }
        if (!doesProductMatchShowcaseBrand(product, showcaseCompanyFilter.brand)) {
          return false;
        }
      }

      if (selectedCategory.toLowerCase() === "mobiles") {
        if (mobileBrandFilter !== "All") {
          const prodBrand = getMobileBrandKey(product).toLowerCase();
          const rawBrand = (product.brand || "").toLowerCase();
          const filterVal = mobileBrandFilter.toLowerCase();
          if (prodBrand !== filterVal && rawBrand !== filterVal) return false;
        }
        if (mobileConditionFilter !== "All" && (product.condition || "new") !== mobileConditionFilter) {
          return false;
        }
        if (
          mobilePtaFilter !== "All" &&
          (product.ptaStatus || "official_pta_approved") !== mobilePtaFilter
        ) {
          return false;
        }
        if (
          mobileStorageFilter !== "All" &&
          (product.storage || "").toLowerCase() !== mobileStorageFilter.toLowerCase()
        ) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === "price_asc") {
      sorted.sort(
        (a, b) => (a.discountPrice || a.originalPrice) - (b.discountPrice || b.originalPrice)
      );
    } else if (sortBy === "price_desc") {
      sorted.sort(
        (a, b) => (b.discountPrice || b.originalPrice) - (a.discountPrice || a.originalPrice)
      );
    } else if (sortBy === "in_stock") {
      sorted.sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0));
    } else {
      sorted.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    }
    return sorted;
  }, [
    products,
    searchQuery,
    selectedCategory,
    showcaseCompanyFilter,
    mobileBrandFilter,
    mobileConditionFilter,
    mobilePtaFilter,
    mobileStorageFilter,
    sortBy,
  ]);

  const handleSelectOffer = (offer: SpecialOffer) => {
    setReturnOfferAfterProduct(null);
    setCheckoutState(null);
    setSelectedOffer(offer);
    setActiveShopTab("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBackFromOffer = () => {
    setSelectedOffer(null);
    setReturnOfferAfterProduct(null);
  };

  const handleOpenWebCarouselPage = (page: WebCarouselPage) => {
    savedScrollBeforeWebPageRef.current = typeof window !== "undefined" ? window.scrollY : 0;
    setSelectedProduct(null);
    setSelectedOffer(null);
    setCheckoutState(null);
    setReturnShowcasePage(null);
    setShowcaseCompanyFilter(null);
    setActiveWebCarouselPage(page);
    setActiveShopTab("home");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBackFromWebCarouselPage = () => {
    setActiveWebCarouselPage(null);
    setReturnShowcasePage(null);
    setShowcaseCompanyFilter(null);
    const restoreY = savedScrollBeforeWebPageRef.current || 0;
    if (typeof window !== "undefined") {
      requestAnimationFrame(() => window.scrollTo({ top: restoreY, behavior: "auto" }));
    }
  };

  const handleReturnToShowcasePage = () => {
    if (!returnShowcasePage) return;
    const targetPage = returnShowcasePage;
    setReturnShowcasePage(null);
    setShowcaseCompanyFilter(null);
    setSelectedCategory("All");
    setMobileBrandFilter("All");
    setSelectedProduct(null);
    setSelectedOffer(null);
    setCheckoutState(null);
    setActiveWebCarouselPage(targetPage);
    setActiveShopTab("home");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBuyNowFromShowcase = (page: WebCarouselPage) => {
    const dest = resolveShowcaseOrderDestination(page, products);
    if (dest.type === "external_url" && dest.url) {
      if (typeof window !== "undefined") {
        window.location.assign(dest.url);
      }
      return;
    }
    if (dest.type === "internal_route" && dest.url) {
      if (typeof window !== "undefined") {
        window.location.assign(dest.url);
      }
      return;
    }
    if (dest.type === "whatsapp") {
      const isUrl = dest.url?.startsWith("http") || dest.url?.startsWith("whatsapp:");
      const msg = isUrl ? "" : (dest.url || `Hello KING SHOP, I would like to order "${page.title}".`);
      if (isUrl && typeof window !== "undefined") {
        window.location.assign(dest.url!);
        return;
      }
      openDirectWhatsAppChat({ message: msg });
      return;
    }
    if (dest.type === "catalog_product") {
      if (dest.reason === "not_found" || !dest.product) {
        showToast("The linked product for this showcase is unavailable.");
        return;
      }
      if (dest.reason === "out_of_stock") {
        showToast(`"${dest.product.name}" is currently out of stock.`);
        return;
      }
      handleOrderNowDirect(dest.product, 1);
      return;
    }
    showToast("No order link or linked product is configured for this showcase yet.");
  };

  const handleMoreModelsFromShowcase = (page: WebCarouselPage) => {
    const brand = resolveShowcaseBrandName(page, products);
    if (!brand) {
      showToast("No company/brand is configured for this showcase yet.");
      return;
    }

    const excludeProductId = (page.linkedProductId || "").trim();
    const matchingAvailable = products.filter(
      (p) =>
        p.isActive !== false &&
        (p.stock || 0) > 0 &&
        (!excludeProductId || p.id !== excludeProductId) &&
        doesProductMatchShowcaseBrand(p, brand)
    );
    const onlyMobiles =
      matchingAvailable.length > 0 &&
      matchingAvailable.every((p) => (p.category || "").trim().toLowerCase() === "mobiles");

    setReturnShowcasePage(page);
    setShowcaseCompanyFilter({ brand, excludeProductId });
    setActiveWebCarouselPage(null);
    setSelectedProduct(null);
    setSelectedOffer(null);
    setCheckoutState(null);
    setActiveShopTab("home");
    setSearchQuery("");
    setMobileConditionFilter("All");
    setMobilePtaFilter("All");
    setMobileStorageFilter("All");
    if (onlyMobiles) {
      setSelectedCategory("Mobiles");
      setMobileBrandFilter(brand);
    } else {
      setSelectedCategory("All");
      setMobileBrandFilter("All");
    }

    setTimeout(() => {
      productsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const handleSelectProduct = (product: CatalogProduct) => {
    if (selectedOffer) {
      setReturnOfferAfterProduct(selectedOffer);
    }
    setCheckoutState(null);
    setSelectedProduct(product);
    setActiveMediaType("photo");
    setActiveMediaIndex(0);
    setOrderQty(1);
    setMobilePaymentTab("cash");
    setActiveShopTab("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
    void trackMissionActivity("browse_products", product.id)
      .then((res) => {
        if (res.verified) setRewardsRefreshTrigger((prev) => prev + 1);
      })
      .catch(() => {});
  };

  const handleBackToListing = () => {
    setSelectedProduct(null);
    if (returnOfferAfterProduct) {
      setSelectedOffer(returnOfferAfterProduct);
      setReturnOfferAfterProduct(null);
    }
    setOrderQty(1);
  };

  const handleOrderOfferFromCard = (offer: SpecialOffer) => {
    const { availableProducts } = resolveOfferProducts(offer.productIds, products, false);
    if (availableProducts.length === 1) {
      const single = availableProducts[0];
      if (single.stock > 0) {
        orderOnWhatsApp(single, undefined, 1);
      } else {
        handleSelectOffer(offer);
      }
      return;
    }
    if (availableProducts.length > 1) {
      handleSelectOffer(offer);
      return;
    }
    orderSpecialOfferOnWhatsApp(offer, { products: [], quantity: 1 });
  };

  const toCartItem = (product: CatalogProduct, quantity: number): CartItem => {
    const unitPrice =
      product.discountPrice &&
      product.discountPrice > 0 &&
      product.discountPrice < product.originalPrice
        ? product.discountPrice
        : product.originalPrice;
    return {
      productId: product.id,
      name: product.name,
      category: product.category,
      imageUrl: product.imageUrls?.[0] || "",
      unitPrice,
      originalPrice: product.originalPrice,
      quantity,
      maxStock: Math.min(20, Math.max(0, product.stock || 0)),
      brand: product.brand,
      model: product.model,
      ram: product.ram,
      storage: product.storage,
      color: product.color,
      ptaStatus: product.ptaStatus,
      condition: product.condition,
      warranty: product.warranty,
    };
  };

  const handleOrderNowDirect = (product: CatalogProduct, qty = 1) => {
    if (product.stock <= 0) return;
    setSelectedOffer(null);
    setCheckoutState({
      items: [toCartItem(product, qty)],
      isCartCheckout: false,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddToCart = (product: CatalogProduct, qty = 1) => {
    const result = addItem(product, qty);
    if (!result.ok) {
      showToast(result.reason || "Item is out of stock.");
      return;
    }
    showToast(result.reason || `Added "${product.name}" to Cart`);
  };

  const handleShareProduct = async (product: CatalogProduct) => {
    const price = product.discountPrice || product.originalPrice;
    const shareText = `${product.name} — Rs. ${price.toLocaleString()} on KING SHOP`;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: product.name,
          text: shareText,
          url: window.location.href,
        });
        return;
      }
    } catch {
      // Fallback to clipboard below
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showToast("Product link copied to clipboard");
      }
    } catch {
      showToast("Ready to share from your browser bar");
    }
  };

  const handleQuickCategorySelect = (targetName: string) => {
    setShowcaseCompanyFilter(null);
    if (targetName === "All") {
      setSelectedCategory("All");
    } else {
      const matched = categories.find(
        (c) => c.toLowerCase() === targetName.toLowerCase()
      );
      setSelectedCategory(matched || targetName);
    }
    setMobileBrandFilter("All");
    setMobileConditionFilter("All");
    setMobilePtaFilter("All");
    setMobileStorageFilter("All");
    setTimeout(() => {
      productsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const getSavingsInfo = (original: number, discount?: number) => {
    if (!discount || discount >= original) return null;
    const diff = original - discount;
    const percent = Math.round((diff / original) * 100);
    return { diff, percent };
  };

  const pendingOrActiveAlertsCount =
    customerOrders.filter((o) => o.status === "pending_cod" || o.status === "pending_whatsapp")
      .length + availableCoupons.length;

  return (
    <div className="king-shop-theme min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans pb-[76px]">
      {/* STICKY WHITE TOP HEADER (Hidden inside Order Now checkout or full Web-Style Carousel Page view) */}
      {!checkoutState && !activeWebCarouselPage && (
        <header className="sticky top-0 left-0 right-0 z-[100] bg-white/95 backdrop-blur-md h-[58px] px-3 sm:px-5 border-b border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex items-center">
          <div className="max-w-5xl mx-auto w-full flex items-center justify-between gap-2">
            {selectedProduct ? (
              /* Product Details Sticky Header */
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToListing}
                    aria-label="Back to Catalog"
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-[#1D4ED8] text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{returnOfferAfterProduct ? "Back to Offer" : "Back"}</span>
                  </button>
                  <span className="text-sm font-black text-[#1D4ED8] tracking-tight truncate">
                    KING SHOP
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleShareProduct(selectedProduct)}
                  aria-label="Share Product"
                  className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </>
            ) : selectedOffer ? (
              /* Special Offer Sticky Header */
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackFromOffer}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-[#1D4ED8] text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Shop</span>
                  </button>
                  <span className="text-sm font-black text-[#1D4ED8] tracking-tight truncate">
                    SPECIAL OFFER
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSupportModalOpen(true)}
                  aria-label="Notifications and Support"
                  className="relative w-10 h-10 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <Bell className="w-4 h-4" />
                </button>
              </>
            ) : (
              /* Main KING SHOP Header (matches reference Screen 1) */
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {!isStandalone && onBackToHome && (
                    <button
                      type="button"
                      onClick={onBackToHome}
                      aria-label="Back to KING App Home"
                      className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center transition cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  )}

                  {/* Bag + Crown Logo (5-tap / long-press Secret Admin trigger preserved) */}
                  <div
                    onClick={handleCatalogLogoClick}
                    onTouchStart={handleCatalogLogoTouchStart}
                    onTouchEnd={handleCatalogLogoTouchEnd}
                    title="KING SHOP"
                    className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-sm relative shrink-0 select-none cursor-pointer active:scale-95 transition"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#1D4ED8] ring-2 ring-white flex items-center justify-center"><Crown className="w-2.5 h-2.5 text-[#FACC15]" /></span>
                  </div>

                  <div className="min-w-0">
                    <h1 className="text-base font-black text-[#1D4ED8] tracking-tight leading-none truncate">
                      KING SHOP
                    </h1>
                    <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                      Shop Smart • Live Better
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSupportModalOpen(true)}
                    aria-label="Notifications and Support"
                    className="relative w-10 h-10 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-100 text-[#1D4ED8] flex items-center justify-center transition cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {pendingOrActiveAlertsCount > 0 && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#1D4ED8] ring-2 ring-white" />
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>
      )}

      {/* Offline / Cached Network Notice Banner */}
      {(!isOnline || usingCachedCatalog) && (
        <div className="bg-blue-50 border-b border-blue-200 px-3 py-2 text-xs text-blue-800">
          <div className="max-w-5xl mx-auto flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <span className="font-semibold">
              {!isOnline
                ? "Offline mode — showing saved catalog cache. Orders resume when back online."
                : "Loading latest catalog updates..."}
            </span>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {shopToast && (
        <div className="fixed top-[66px] left-1/2 -translate-x-1/2 z-[140] bg-[#0F172A] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 animate-in fade-in duration-150">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{shopToast}</span>
        </div>
      )}

      {/* MAIN CONTENT SHELL */}
      {activeWebCarouselPage && !checkoutState && activeShopTab === "home" ? (
        <main className="flex-1 w-full">
          <WebCarouselPageView
            page={activeWebCarouselPage}
            onBack={handleBackFromWebCarouselPage}
            onBuyNow={handleBuyNowFromShowcase}
            onMoreModels={handleMoreModelsFromShowcase}
            onOpenAuth={() => openAuthModal("login")}
            onNavigateToCatalog={() => {
              setActiveWebCarouselPage(null);
              setActiveShopTab("home");
              if (typeof window !== "undefined") {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
          />
        </main>
      ) : (
      <main className="flex-1 max-w-5xl mx-auto w-full px-3 sm:px-5 pt-3 space-y-4">
        {checkoutState ? (
          <KingShopCheckoutView
            items={checkoutState.items}
            isCartCheckout={checkoutState.isCartCheckout}
            availableCoupons={availableCoupons}
            onBack={() => setCheckoutState(null)}
            onOrderConfirmed={() => {
              if (checkoutState.isCartCheckout) {
                clearCart();
              }
              void loadCustomerOrders();
              setRewardsRefreshTrigger((prev) => prev + 1);
            }}
            onViewOrders={() => {
              setCheckoutState(null);
              setActiveWebCarouselPage(null);
              setReturnShowcasePage(null);
              setShowcaseCompanyFilter(null);
              setSelectedProduct(null);
              setSelectedOffer(null);
              setActiveShopTab("profile");
            }}
            onContinueShopping={() => {
              setCheckoutState(null);
              setActiveWebCarouselPage(null);
              setReturnShowcasePage(null);
              setShowcaseCompanyFilter(null);
              setSelectedProduct(null);
              setSelectedOffer(null);
              setActiveShopTab("home");
            }}
          />
        ) : activeShopTab === "rewards" ? (
          <div className="space-y-3 animate-in fade-in duration-200">
            <KingShopRewardsSection
              refreshTrigger={rewardsRefreshTrigger}
              onBalanceUpdate={() => {}}
            />
          </div>
        ) : activeShopTab === "cart" ? (
          <KingShopCartView
            onBrowseHome={() => setActiveShopTab("home")}
            onProceedToCheckout={() => {
              if (cartItems.length === 0) return;
              setCheckoutState({ items: cartItems, isCartCheckout: true });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : activeShopTab === "profile" ? (
          <KingShopProfileView
            orders={customerOrders}
            isLoadingOrders={isLoadingOrders}
            ordersError={ordersError}
            onRefreshOrders={() => void loadCustomerOrders()}
            onBrowseHome={() => setActiveShopTab("home")}
            onOpenRewards={() => setActiveShopTab("rewards")}
            onOpenSupport={() => setIsSupportModalOpen(true)}
          />
        ) : selectedProduct ? (
          /* PRODUCT DETAILS VIEW (White + Blue, matching reference Screen 2) */
          <div className="max-w-2xl mx-auto space-y-4 pb-6 animate-in fade-in duration-200">
            {/* Gallery Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-3 shadow-sm space-y-2.5">
              <div className="relative w-full aspect-square sm:aspect-[4/3] bg-[#F8FAFC] rounded-2xl overflow-hidden flex items-center justify-center border border-slate-100">
                {activeMediaType === "photo" ? (
                  selectedProduct.imageUrls[activeMediaIndex] || selectedProduct.imageUrls[0] ? (
                    <img
                      src={selectedProduct.imageUrls[activeMediaIndex] || selectedProduct.imageUrls[0]}
                      alt={selectedProduct.name}
                      className="w-full h-full object-contain p-2"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-slate-400">
                      <Package className="w-12 h-12 stroke-1 mb-1" />
                      <span className="text-xs font-bold">No Image</span>
                    </div>
                  )
                ) : selectedProduct.videoUrls[activeMediaIndex] ? (
                  <video
                    src={selectedProduct.videoUrls[activeMediaIndex]}
                    controls
                    playsInline
                    onPlay={() => {
                      void trackMissionActivity("watch_video", `${selectedProduct.id}_v${activeMediaIndex}`)
                        .then((res) => {
                          if (res.verified) setRewardsRefreshTrigger((prev) => prev + 1);
                        })
                        .catch(() => {});
                    }}
                    className="w-full h-full object-contain bg-slate-900"
                  />
                ) : null}

                <div className="absolute top-3 left-3">
                  <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-slate-700 backdrop-blur-sm shadow-sm flex items-center gap-1">
                    {activeMediaType === "photo" ? (
                      <>
                        <ImageIcon className="w-3 h-3 text-[#1D4ED8]" />
                        <span>
                          {activeMediaIndex + 1}/{Math.max(1, selectedProduct.imageUrls.length)}
                        </span>
                      </>
                    ) : (
                      <>
                        <Film className="w-3 h-3 text-[#1D4ED8]" />
                        <span>
                          Video {activeMediaIndex + 1}/{selectedProduct.videoUrls.length}
                        </span>
                      </>
                    )}
                  </span>
                </div>

                <div className="absolute top-3 right-3">
                  {selectedProduct.stock > 0 ? (
                    <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 shadow-sm">
                      ✓ In Stock ({selectedProduct.stock})
                    </span>
                  ) : (
                    <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 shadow-sm">
                      Out of Stock
                    </span>
                  )}
                </div>
              </div>

              {(selectedProduct.imageUrls.length > 1 || selectedProduct.videoUrls.length > 0) && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {selectedProduct.imageUrls.map((url, idx) => {
                    const isSelected = activeMediaType === "photo" && activeMediaIndex === idx;
                    return (
                      <button
                        key={`p-thumb-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveMediaType("photo");
                          setActiveMediaIndex(idx);
                        }}
                        className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer bg-[#F8FAFC] ${
                          isSelected
                            ? "border-[#1D4ED8] ring-2 ring-blue-100"
                            : "border-slate-200 opacity-75 hover:opacity-100"
                        }`}
                      >
                        {url ? (
                          <img
                            src={url}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-contain p-0.5"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                  {selectedProduct.videoUrls.map((_vUrl, idx) => {
                    const isSelected = activeMediaType === "video" && activeMediaIndex === idx;
                    return (
                      <button
                        key={`v-thumb-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveMediaType("video");
                          setActiveMediaIndex(idx);
                        }}
                        className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 flex flex-col items-center justify-center gap-0.5 transition cursor-pointer bg-blue-50 text-[#1D4ED8] ${
                          isSelected
                            ? "border-[#1D4ED8] ring-2 ring-blue-100"
                            : "border-slate-200 opacity-80 hover:opacity-100"
                        }`}
                      >
                        <Film className="w-4 h-4" />
                        <span className="text-[9px] font-extrabold">Video</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Product Details Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#1D4ED8] bg-[#EFF6FF] border border-blue-100 px-2.5 py-0.5 rounded-lg">
                    {selectedProduct.category}
                  </span>
                  {selectedProduct.stock > 0 ? (
                    <span className="text-[11px] font-bold text-emerald-700">
                      In Stock • Ready to Ship
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-rose-600">
                      Currently Out of Stock
                    </span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
                  {selectedProduct.name}
                </h2>
              </div>

              {/* Price Display */}
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl font-black text-[#1D4ED8] tabular-nums">
                  Rs. {(selectedProduct.discountPrice || selectedProduct.originalPrice).toLocaleString()}
                </span>
                {selectedProduct.discountPrice &&
                  selectedProduct.discountPrice < selectedProduct.originalPrice && (
                    <>
                      <span className="text-sm font-semibold text-slate-400 line-through tabular-nums">
                        Rs. {selectedProduct.originalPrice.toLocaleString()}
                      </span>
                      <span className="text-xs font-extrabold px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                        {getSavingsInfo(selectedProduct.originalPrice, selectedProduct.discountPrice)?.percent}% OFF
                      </span>
                    </>
                  )}
              </div>

              {/* Description */}
              {selectedProduct.description && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {selectedProduct.description}
                </p>
              )}

              {/* Smartphone Specifications Card */}
              {(selectedProduct.category.toLowerCase() === "mobiles" ||
                selectedProduct.brand ||
                selectedProduct.model ||
                selectedProduct.ram ||
                selectedProduct.storage) && (
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-[#1D4ED8]" />
                      <span>Smartphone Specifications</span>
                    </h3>
                    {selectedProduct.ptaStatus && (
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                          selectedProduct.ptaStatus === "official_pta_approved"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-100 border-slate-200 text-slate-700"
                        }`}
                      >
                        {selectedProduct.ptaStatus === "official_pta_approved"
                          ? "Official PTA Approved"
                          : "Non-PTA / Factory"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(selectedProduct.brand || selectedProduct.model) && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-500 block">
                          Brand &amp; Model
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {[selectedProduct.brand, selectedProduct.model].filter(Boolean).join(" ")}
                        </span>
                      </div>
                    )}
                    {(selectedProduct.ram || selectedProduct.storage) && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                          <HardDrive className="w-3 h-3 text-[#1D4ED8]" />
                          Memory &amp; Storage
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {[selectedProduct.ram, selectedProduct.storage].filter(Boolean).join(" / ")}
                        </span>
                      </div>
                    )}
                    {selectedProduct.color && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-500 block">Color</span>
                        <span className="font-extrabold text-slate-900">{selectedProduct.color}</span>
                      </div>
                    )}
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Cpu className="w-3 h-3 text-[#1D4ED8]" />
                        Condition
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {selectedProduct.condition === "used"
                          ? "Pre-Owned / Used"
                          : "Brand New (Box Pack)"}
                      </span>
                    </div>
                  </div>

                  {selectedProduct.warranty && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                      <span>
                        <strong className="text-slate-900">Warranty:</strong>{" "}
                        {selectedProduct.warranty}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Mobiles Cash vs Monthly Qist Informational Selector */}
              {selectedProduct.category.toLowerCase() === "mobiles" && (
                <div className="space-y-2.5">
                  <div className="p-1 rounded-2xl bg-slate-100 border border-slate-200 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setMobilePaymentTab("cash")}
                      className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        mobilePaymentTab === "cash"
                          ? "bg-[#1D4ED8] text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Full Cash / COD (Active)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobilePaymentTab("qist")}
                      className={`flex-1 min-h-[40px] py-2 px-3 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        mobilePaymentTab === "qist"
                          ? "bg-[#1D4ED8] text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Monthly Qist (Coming Soon)
                    </button>
                  </div>

                  {mobilePaymentTab === "qist" && (
                    <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-blue-200 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#1D4ED8]" />
                        <h4 className="text-xs font-extrabold text-slate-900">
                          Monthly Installments (Qist) Information
                        </h4>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 block">
                            Estimated Down Payment
                          </span>
                          <span className="font-extrabold text-[#1D4ED8] tabular-nums">
                            {selectedProduct.minDownPaymentPercent || 25}% (Rs.{" "}
                            {Math.round(
                              ((selectedProduct.discountPrice || selectedProduct.originalPrice) *
                                (selectedProduct.minDownPaymentPercent || 25)) /
                                100
                            ).toLocaleString()}
                            )
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white border border-blue-100">
                          <span className="text-[10px] text-slate-500 block">Tenures</span>
                          <span className="font-extrabold text-slate-900">3, 6, 9, 12 Months</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 flex items-start gap-1.5 leading-relaxed">
                        <Info className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                        <span>
                          Monthly Installments (Qist) are pending licensed banking partner onboarding. Order now via Cash on Delivery or WhatsApp below.
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Quantity Selector */}
              <div className="flex items-center justify-between bg-[#F8FAFC] border border-slate-200 rounded-2xl px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">Quantity:</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    Total: Rs.{" "}
                    {(
                      (selectedProduct.discountPrice || selectedProduct.originalPrice) * orderQty
                    ).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={orderQty <= 1}
                    onClick={() => setOrderQty((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-800 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-7 text-center text-sm font-extrabold text-slate-900 tabular-nums">
                    {orderQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={
                      selectedProduct.stock <= 0 ||
                      orderQty >= Math.min(20, Math.max(1, selectedProduct.stock || 1))
                    }
                    onClick={() =>
                      setOrderQty((q) =>
                        Math.min(20, Math.max(1, selectedProduct.stock || 1), q + 1)
                      )
                    }
                    className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-800 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Primary CTA: ONE clear ORDER NOW button + secondary Add to Cart & WhatsApp */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={selectedProduct.stock <= 0}
                  onClick={() => handleOrderNowDirect(selectedProduct, orderQty)}
                  className="w-full min-h-[52px] py-3.5 px-5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm tracking-wide shadow-lg shadow-blue-700/25 flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>{selectedProduct.stock > 0 ? "ORDER NOW" : "OUT OF STOCK"}</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => handleAddToCart(selectedProduct, orderQty)}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 disabled:opacity-40 text-[#1D4ED8] font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => orderOnWhatsApp(selectedProduct, undefined, orderQty)}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-40 text-emerald-800 font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp Chat</span>
                  </button>
                </div>
              </div>

              {/* Trust Card (matching reference Screen 2) */}
              <div className="p-3.5 rounded-2xl bg-[#EFF6FF] border border-blue-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900">
                    Secure &amp; Reliable
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Your order is safe with KING SHOP — Cash on Delivery &amp; verified stock.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : selectedOffer ? (
          /* INLINE SPECIAL OFFER DETAILS + MORE OFFERS CAROUSEL */
          <div className="max-w-2xl mx-auto pb-6">
            <SpecialOfferDetailsModal
              variant="section"
              offer={selectedOffer}
              products={products}
              otherOffers={specialOffers.filter((item) => item.id !== selectedOffer.id)}
              serverNowMs={serverNowMs}
              onClose={handleBackFromOffer}
              onSelectProduct={handleSelectProduct}
              onSwitchOffer={handleSelectOffer}
              onOrderOfferCard={handleOrderOfferFromCard}
              onOrderProduct={(product, qty) => orderOnWhatsApp(product, undefined, qty)}
              onOrderOffer={(offer, linkedProducts, qty) =>
                orderSpecialOfferOnWhatsApp(offer, { products: linkedProducts, quantity: qty })
              }
            />
          </div>
        ) : (
          /* HOME & CATALOG LISTING SCREEN (White + Blue, matching reference Screen 1) */
          <div className="space-y-4 pb-4 animate-in fade-in duration-200">
            {/* Search Products Input Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full min-h-[46px] bg-white border border-slate-200 focus:border-[#1D4ED8] rounded-2xl pl-10 pr-20 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none transition"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSearchModalOpen(true)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 text-[11px] font-bold text-[#1D4ED8] cursor-pointer"
                >
                  Quick Find
                </button>
              )}
            </div>

            {/* Royal Blue Hero Banner ("Shop Smart • Live Better with KING SHOP") */}
            <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] text-white p-5 shadow-md shadow-blue-900/15">
              <div className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-sky-300/20 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-center justify-between gap-4">
                <div className="space-y-2 max-w-[62%]">
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-lg text-blue-50">
                    <Crown className="w-3 h-3 text-amber-300" />
                    <span>Official Store</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black leading-tight tracking-tight">
                    Shop Smart
                    <br />
                    Live Better
                  </h2>
                  <p className="text-xs text-blue-100 font-medium">with KING SHOP</p>
                  <div className="pt-1 flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        productsSectionRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        })
                      }
                      className="min-h-[38px] px-4 py-2 rounded-xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-xs font-extrabold shadow-sm active:scale-95 transition cursor-pointer"
                    >
                      Shop Now
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveShopTab("rewards")}
                      className="min-h-[38px] px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Rewards</span>
                    </button>
                  </div>
                </div>

                {/* Decorative Phone Card Art (matches reference banner layout cleanly) */}
                <div className="w-28 sm:w-36 shrink-0 flex items-center justify-center">
                  <div className="w-24 h-32 sm:w-28 sm:h-36 rounded-2xl bg-gradient-to-b from-slate-100 to-slate-200 border-2 border-white/80 shadow-xl p-2 flex flex-col justify-between rotate-3">
                    <div className="flex items-center justify-between">
                      <div className="w-4 h-4 rounded-full bg-slate-800/80" />
                      <div className="w-4 h-4 rounded-full bg-slate-800/80" />
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 h-20 flex flex-col items-center justify-center text-white p-1.5">
                      <Crown className="w-5 h-5 mb-0.5" />
                      <span className="text-[9px] font-extrabold tracking-wider">KING</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Category Icon Row (Mobiles, Accessories, Electronics, More) */}
            <section aria-label="Quick Categories" className="grid grid-cols-4 gap-2 sm:gap-3">
              {[
                { label: "Mobiles", icon: Smartphone, target: "Mobiles" },
                { label: "Accessories", icon: Headphones, target: "Accessories" },
                { label: "Electronics", icon: Monitor, target: "Electronics" },
                { label: "More", icon: LayoutGrid, target: "All" },
              ].map((item) => {
                const IconComp = item.icon;
                const isActive =
                  selectedCategory.toLowerCase() === item.target.toLowerCase();
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleQuickCategorySelect(item.target)}
                    className="flex flex-col items-center gap-1.5 py-1.5 cursor-pointer group"
                  >
                    <div
                      className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition ${
                        isActive
                          ? "bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-md shadow-blue-700/20"
                          : "bg-[#EFF6FF] border-blue-100 text-[#1D4ED8] group-hover:bg-blue-100"
                      }`}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[11px] font-bold truncate max-w-full ${
                        isActive ? "text-[#1D4ED8]" : "text-slate-700"
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Special Offers Carousel */}
            {(() => {
              const categoryFilteredOffers = specialOffers.filter((offer) => {
                if (selectedCategory.toLowerCase() === "all") return true;
                const matchedProducts = products.filter((p) =>
                  (offer.productIds || []).includes(p.id)
                );
                if (matchedProducts.length > 0) {
                  return matchedProducts.some(
                    (p) =>
                      (p.category || "").trim().toLowerCase() ===
                      selectedCategory.toLowerCase()
                  );
                }
                return (offer.title + " " + (offer.badgeText || ""))
                  .toLowerCase()
                  .includes(selectedCategory.toLowerCase());
              });

              if (categoryFilteredOffers.length === 0 && !isOffersLoading) return null;

              return (
                <KingSpecialOffersCarousel
                  offers={categoryFilteredOffers}
                  isLoading={isOffersLoading}
                  nowMs={serverNowMs}
                  onSelectOffer={handleSelectOffer}
                  onOrderOffer={handleOrderOfferFromCard}
                />
              );
            })()}

            {/* Web-Style Interactive Brand & Campaign Carousels */}
            {webCarouselState.carousels.length > 0 && (
              <WebCarouselsSection
                carousels={webCarouselState.carousels}
                pages={webCarouselState.pages}
                onSelectCarouselItem={(_carousel, _item, page) => {
                  handleOpenWebCarouselPage(page);
                }}
              />
            )}

            {/* Sticky Category Filters Row + Sort Controls */}
            <div className="sticky top-[58px] z-[85] -mx-3 sm:-mx-5 px-3 sm:px-5 py-2.5 bg-[#F8FAFC]/95 backdrop-blur-md border-y border-slate-200/80 space-y-2">
              {returnShowcasePage && (
                <div
                  data-showcase-return-bar="true"
                  className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-blue-100"
                >
                  <button
                    type="button"
                    onClick={handleReturnToShowcasePage}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Showcase</span>
                  </button>
                  {showcaseCompanyFilter && (
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700 min-w-0">
                      <span className="truncate">
                        Company: <strong className="text-[#1D4ED8]">{showcaseCompanyFilter.brand}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowcaseCompanyFilter(null);
                          setSelectedCategory("All");
                          setMobileBrandFilter("All");
                        }}
                        className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-600 shrink-0 cursor-pointer"
                      >
                        Show All Brands
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                  {categories.map((cat) => {
                    const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setShowcaseCompanyFilter(null);
                          setSelectedCategory(cat);
                          if (cat.toLowerCase() !== "mobiles") {
                            setMobileBrandFilter("All");
                            setMobileConditionFilter("All");
                            setMobilePtaFilter("All");
                            setMobileStorageFilter("All");
                          }
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold shrink-0 transition cursor-pointer ${
                          isSelected
                            ? "bg-[#1D4ED8] text-white shadow-sm shadow-blue-700/20"
                            : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <div className="relative shrink-0">
                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="min-h-[38px] pl-7 pr-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 focus:border-[#1D4ED8] focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: Low</option>
                    <option value="price_desc">Price: High</option>
                    <option value="in_stock">In Stock</option>
                  </select>
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#1D4ED8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Mobile Sub-Filters when Mobiles selected */}
              {selectedCategory.toLowerCase() === "mobiles" && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                  <select
                    aria-label="Filter Condition"
                    value={mobileConditionFilter}
                    onChange={(e) =>
                      setMobileConditionFilter(e.target.value as "All" | "new" | "used")
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                  >
                    <option value="All">All Conditions</option>
                    <option value="new">Brand New</option>
                    <option value="used">Used / Pre-Owned</option>
                  </select>

                  <select
                    aria-label="Filter PTA Status"
                    value={mobilePtaFilter}
                    onChange={(e) =>
                      setMobilePtaFilter(
                        e.target.value as "All" | "official_pta_approved" | "non_pta"
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                  >
                    <option value="All">All PTA</option>
                    <option value="official_pta_approved">Official PTA</option>
                    <option value="non_pta">Non-PTA</option>
                  </select>

                  {mobileStorages.length > 1 && (
                    <select
                      aria-label="Filter Storage"
                      value={mobileStorageFilter}
                      onChange={(e) => setMobileStorageFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700"
                    >
                      {mobileStorages.map((s) => (
                        <option key={s} value={s}>
                          {s === "All" ? "All Storage" : s}
                        </option>
                      ))}
                    </select>
                  )}

                  {mobileBrandFilter !== "All" && (
                    <button
                      type="button"
                      onClick={() => setMobileBrandFilter("All")}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[#1D4ED8] text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <span>{getMobileBrandLabel(mobileBrandFilter)}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Brands Carousel when Mobiles selected */}
            {selectedCategory.toLowerCase() === "mobiles" && (
              <KingMobileTypesCarousel
                mobileProducts={products.filter(
                  (p) => (p.category || "").trim().toLowerCase() === "mobiles"
                )}
                isLoading={isLoading}
                selectedBrand={mobileBrandFilter}
                onSelectBrand={(brandKey) => {
                  setShowcaseCompanyFilter(null);
                  setMobileBrandFilter(brandKey);
                }}
              />
            )}

            {/* Top Products Section Header */}
            <div
              ref={productsSectionRef}
              className="scroll-mt-[136px] flex items-center justify-between gap-2 pt-1 px-0.5"
            >
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900">
                  {showcaseCompanyFilter
                    ? `${showcaseCompanyFilter.brand} Models`
                    : selectedCategory === "All"
                    ? "Top Products"
                    : selectedCategory}
                </h2>
                <span className="text-xs font-bold text-slate-500">
                  ({filteredProducts.length})
                </span>
              </div>
              {(selectedCategory !== "All" || showcaseCompanyFilter) && (
                <button
                  type="button"
                  onClick={() => handleQuickCategorySelect("All")}
                  className="text-xs font-extrabold text-[#1D4ED8] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>See All</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Product Grid (Two columns mobile -> 3/4 columns desktop) */}
            {isLoading && filteredProducts.length === 0 ? (
              <div className="py-12 text-center space-y-3 bg-white border border-slate-200 rounded-3xl">
                <div className="w-9 h-9 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
                  Loading KING SHOP Catalog...
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-12 px-4 text-center bg-white border border-slate-200 rounded-3xl space-y-3 shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] mx-auto">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">No Products Found</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  {showcaseCompanyFilter
                    ? `No other available models found for ${showcaseCompanyFilter.brand}.`
                    : searchQuery || selectedCategory !== "All" || mobileBrandFilter !== "All"
                    ? "No items matched your current search or filter."
                    : "The catalog has no published items yet."}
                </p>
                {(searchQuery ||
                  selectedCategory !== "All" ||
                  mobileBrandFilter !== "All" ||
                  Boolean(showcaseCompanyFilter)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setShowcaseCompanyFilter(null);
                      setSelectedCategory("All");
                      setMobileBrandFilter("All");
                      setMobileConditionFilter("All");
                      setMobilePtaFilter("All");
                      setMobileStorageFilter("All");
                    }}
                    className="text-xs font-extrabold px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredProducts.map((product) => {
                  const savings = getSavingsInfo(product.originalPrice, product.discountPrice);
                  const displayPrice = product.discountPrice || product.originalPrice;
                  const primaryImage = product.imageUrls[0] || "";
                  const outOfStock = product.stock <= 0;

                  return (
                    <div
                      key={product.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectProduct(product)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectProduct(product);
                        }
                      }}
                      className="bg-white border border-slate-200 hover:border-blue-400 rounded-2xl overflow-hidden shadow-sm hover:shadow-md flex flex-col justify-between cursor-pointer transition-all group focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    >
                      {/* Light Product Image Stage */}
                      <div className="relative w-full aspect-square bg-[#F8FAFC] border-b border-slate-100 overflow-hidden flex items-center justify-center">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={product.name}
                            loading="lazy"
                            className="w-full h-full object-contain p-2 group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400">
                            <Package className="w-9 h-9 stroke-1 mb-1" />
                            <span className="text-[10px] font-bold">No Image</span>
                          </div>
                        )}

                        {(savings || product.videoUrls.length > 0) && (
                          <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1 pointer-events-none">
                            {savings ? (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-[#1D4ED8] text-white shadow-sm truncate">
                                {savings.percent}% OFF
                              </span>
                            ) : (
                              <span />
                            )}
                            {product.videoUrls.length > 0 && (
                              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-white/95 border border-slate-200 text-[#1D4ED8] flex items-center gap-0.5 shadow-sm shrink-0">
                                <Film className="w-2.5 h-2.5" />
                                <span>Video</span>
                              </span>
                            )}
                          </div>
                        )}

                        {product.category.toLowerCase() === "mobiles" && product.ptaStatus && (
                          <span
                            className={`absolute bottom-2 right-2 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md border shadow-sm ${
                              product.ptaStatus === "official_pta_approved"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-white/95 border-slate-200 text-slate-700"
                            }`}
                          >
                            {product.ptaStatus === "official_pta_approved" ? "PTA" : "Non-PTA"}
                          </span>
                        )}
                      </div>

                      {/* Card Details */}
                      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between space-y-2">
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-[#1D4ED8] transition-colors">
                            {product.name}
                          </h3>
                          {product.category.toLowerCase() === "mobiles" && (
                            <div className="text-[10px] text-slate-500 font-semibold mt-0.5 truncate">
                              {[
                                product.brand,
                                product.ram && product.storage
                                  ? `${product.ram}/${product.storage}`
                                  : product.storage || product.ram,
                                product.condition === "used" ? "Used" : "New",
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-1.5 border-t border-slate-100">
                          <div>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-sm font-black text-[#1D4ED8] tabular-nums">
                                Rs. {displayPrice.toLocaleString()}
                              </span>
                              {product.discountPrice &&
                                product.discountPrice < product.originalPrice && (
                                  <span className="text-[10px] font-semibold text-slate-400 line-through tabular-nums">
                                    Rs. {product.originalPrice.toLocaleString()}
                                  </span>
                                )}
                            </div>
                            <div className="text-[10px] font-bold mt-0.5">
                              {outOfStock ? (
                                <span className="text-rose-600">Out of Stock</span>
                              ) : (
                                <span className="text-emerald-700">
                                  In Stock ({product.stock})
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Card Actions: Add to Cart + ORDER NOW */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`Add ${product.name} to cart`}
                              disabled={outOfStock}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddToCart(product, 1);
                              }}
                              className="w-9 h-9 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ShoppingCart className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOrderNowDirect(product, 1);
                              }}
                              className="flex-1 h-9 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-extrabold tracking-wide transition cursor-pointer disabled:cursor-not-allowed"
                            >
                              {outOfStock ? "SOLD OUT" : "ORDER NOW"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
      )}

      {/* QUICK SEARCH MODAL */}
      {isSearchModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="smart-search-modal-title"
          onClick={closeSearchModal}
          className="fixed inset-0 z-[120] bg-slate-950/50 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed top-[70px] left-1/2 -translate-x-1/2 w-[94%] max-w-md z-[125] bg-white border border-slate-200 rounded-2xl shadow-2xl p-4 space-y-3 max-h-[calc(100vh-140px)] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8]">
                  <Search className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="smart-search-modal-title" className="text-sm font-extrabold text-slate-900">
                    Search Products
                  </h3>
                  <p className="text-[11px] text-slate-500">Find products in KING SHOP</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSearchModal}
                aria-label="Close Search Modal"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") closeSearchModal();
                }}
                placeholder="Search smartphones, headphones, brands..."
                className="w-full bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] text-slate-900 text-xs rounded-xl pl-9 pr-9 py-2.5 focus:outline-none"
              />
              <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3 top-2.5" />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search text"
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="text-xs font-bold text-[#1D4ED8]">
              {filteredProducts.length} matching{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </div>

            {searchQuery.trim() && filteredProducts.length > 0 && (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1 border-t border-slate-100">
                {filteredProducts.slice(0, 6).map((item) => (
                  <button
                    key={`instant-${item.id}`}
                    type="button"
                    onClick={() => {
                      closeSearchModal();
                      handleSelectProduct(item);
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-left transition cursor-pointer"
                  >
                    {item.imageUrls[0] ? (
                      <img
                        src={item.imageUrls[0]}
                        alt={item.name}
                        loading="lazy"
                        className="w-10 h-10 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-400">
                        <Package className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                      <div className="text-[11px] font-extrabold text-[#1D4ED8] tabular-nums">
                        Rs. {(item.discountPrice || item.originalPrice).toLocaleString()}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NOTIFICATIONS & SUPPORT MODAL */}
      <KingShopSupportModal
        isOpen={isSupportModalOpen}
        onClose={() => setIsSupportModalOpen(false)}
        orders={customerOrders}
        availableCoupons={availableCoupons}
        specialOffers={specialOffers}
        isSignedIn={Boolean(user)}
        onOpenSignIn={() => openAuthModal("login")}
        onOpenOrders={() => {
          setSelectedProduct(null);
          setSelectedOffer(null);
          setCheckoutState(null);
          setActiveShopTab("profile");
        }}
        onSelectOffer={handleSelectOffer}
      />

      {/* FIXED 4-TAB MOBILE BOTTOM NAVIGATION (Home, Rewards, Cart w/ badge, Profile) */}
      <nav
        aria-label="KING SHOP Navigation"
        className="fixed bottom-0 left-0 right-0 z-[95] bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-lg mx-auto h-[62px] grid grid-cols-4 items-center px-2">
          {[
            { id: "home" as ShopTab, label: "Home", icon: HomeIcon },
            { id: "rewards" as ShopTab, label: "Rewards", icon: Crown },
            { id: "cart" as ShopTab, label: "Cart", icon: ShoppingCart, badge: totalItemsCount },
            { id: "profile" as ShopTab, label: "Profile", icon: UserIcon },
          ].map((tab) => {
            const Icon = tab.icon;
              const isActive =
                activeShopTab === tab.id &&
                !checkoutState &&
                !selectedProduct &&
                !selectedOffer &&
                !activeWebCarouselPage;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCheckoutState(null);
                    setActiveWebCarouselPage(null);
                    setReturnShowcasePage(null);
                    setShowcaseCompanyFilter(null);
                    setSelectedProduct(null);
                    setSelectedOffer(null);
                    setReturnOfferAfterProduct(null);
                    setActiveShopTab(tab.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-xl transition cursor-pointer ${
                  isActive
                    ? "text-[#1D4ED8]"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  {typeof tab.badge === "number" && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center leading-none shadow-sm">
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] ${isActive ? "font-extrabold" : "font-semibold"}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
