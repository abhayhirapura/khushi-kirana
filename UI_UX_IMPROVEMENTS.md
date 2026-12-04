# UI/UX Improvements

The production-upgrade branch provides a pickup-first grocery experience with:

- Green/white grocery visual language and responsive card-based catalog.
- Hindi, English, Hinglish, and Gujarati labels.
- Search suggestions, category/subcategory navigation, sorting, quality filters, and stock-only filtering.
- Skeleton loading, retryable API error state, empty state, and mobile bottom navigation.
- Variant-aware product cards, wishlist, comparison, quick-fill ration basket, cart, checkout, and order tracking.
- Large-text and low-bandwidth controls for rural/mobile users.
- Admin portal sections for inventory, orders, POS, invoices, settings, reports, and operations.

This pass adds a visible loading announcement to prevent the cold-start catalog from appearing empty before the API response arrives.

