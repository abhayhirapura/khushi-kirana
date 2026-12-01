export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Khushi Kirana Platform API',
    version: '2.0.0',
    description: 'Commercial-grade Pickup-First Grocery E-Commerce & Automated Kirana Business Management API. Strictly enforces permitted kirana categories and separates customer and private shopkeeper surfaces.'
  },
  servers: [
    { url: '/api/v1', description: 'Versioned API v1' },
    { url: '/api', description: 'Compatibility API' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    }
  },
  paths: {
    '/health': { get: { summary: 'API Health Check', responses: { '200': { description: 'Healthy' } } } },
    '/auth/otp/request': { post: { summary: 'Request Mobile Login OTP', responses: { '200': { description: 'OTP issued' } } } },
    '/auth/otp/verify': { post: { summary: 'Verify Mobile OTP & Issue Customer JWT', responses: { '200': { description: 'Authenticated' } } } },
    '/products': { get: { summary: 'List & search permitted kirana products (customer-safe pricing DTO)', responses: { '200': { description: 'Paginated catalog' } } } },
    '/products/ai-assistant': { post: { summary: 'Multilingual AI Shopping Assistant', responses: { '200': { description: 'Catalog-matched cart preview' } } } },
    '/orders/store-config': { get: { summary: 'Public store pickup & conditional delivery config', responses: { '200': { description: 'Store config' } } } },
    '/orders': { post: { summary: 'Create pickup-first or conditional delivery order', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Order created' } } } },
    '/payments/razorpay/order': { post: { summary: 'Create backend-calculated Razorpay order', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Gateway order' } } } },
    '/payments/razorpay/verify': { post: { summary: 'Cryptographically verify Razorpay payment', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Payment verified' } } } },
    '/payments/webhooks/razorpay': { post: { summary: 'Idempotent Razorpay webhook receiver', responses: { '200': { description: 'Processed' } } } },
    '/admin/auth/login': { post: { summary: 'Private Shopkeeper/Admin Portal Login (with optional 2FA)', responses: { '200': { description: 'Admin session token' } } } },
    '/admin/products': { post: { summary: 'No-code product creation with auto-categorization & prohibited check', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } } },
    '/admin/invoices/scan': { post: { summary: 'Universal AI Invoice, Kachha Bill & Voice Purchase Scanner', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Extracted invoice' } } } },
    '/admin/delivery-toggle': { put: { summary: 'Instantly toggle Home Delivery ON/OFF', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } } },
    '/pos/sales': { post: { summary: 'Create Physical Store POS Sale synced with online stock', security: [{ bearerAuth: [] }], responses: { '201': { description: 'POS sale created' } } } },
    '/admin/accounting/report': { get: { summary: 'Deterministic P&L, revenue, COGS & balance sheet summary', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Accounting report' } } } }
  }
};
