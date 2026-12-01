import express from 'express';
import multer from 'multer';
import {
  bootstrapOwnerAccount,
  loginAdminPortal,
  setupAdmin2FA,
  enableAdmin2FA,
  revokeAllSessions,
  requestAdminPasswordRecovery,
  confirmAdminPasswordRecovery
} from '../controllers/authController.js';
import {
  adminGetProducts,
  adminCategorizePreview,
  adminCreateProduct,
  adminUpdateProduct,
  adminBulkImportProducts,
  adminDeleteProduct,
  adminUploadProductImage
} from '../controllers/productController.js';
import {
  adminGetOrders,
  adminUpdateOrderStatus,
  adminTogglePackingItem,
  adminVerifyPickupHandover,
  adminApproveOrder,
  adminRejectOrder,
  adminProposePartialFulfilment,
  adminRemindPickup,
  adminConfirmDirectUpiPayment
} from '../controllers/orderController.js';
import {
  adminRefundOrder,
  adminPaymentReconciliation
} from '../controllers/paymentController.js';
import {
  getAdminDashboardStats,
  getStoreSettings,
  updateStoreSettings,
  getOwnerPaymentSettings,
  updateOwnerPaymentSettings,
  toggleDeliveryInstant,
  adminSearchCustomers,
  adminGetCustomerDetail,
  adminUpdateCustomerCrm,
  adminBlockCustomer,
  adminListStaff,
  adminCreateStaff,
  adminUpdateStaffRole,
  adminGetPricingRules,
  adminCreatePricingRule,
  adminGetPriceHistory,
  adminApprovePriceHistory,
  adminRollbackPriceHistory,
  adminInventoryAnalytics,
  adminAdjustStock,
  getInventoryMovements,
  adminGetAuditLogs,
  adminManageCoupons,
  adminGetProductRequests,
  adminExportBackup,
  adminRestoreBackup,
  adminListDiskBackups,
  adminRunDiskBackup,
  getBusinessReadiness,
  transitionCatalogToLive,
  adminVerifyRealProduct
} from '../controllers/adminController.js';
import {
  getKhataAccounts,
  getCustomerKhataLedger,
  recordKhataRepayment,
  listSuppliers,
  createSupplier,
  updateSupplier,
  listSupplierInvoices,
  scanSupplierInvoice,
  applyScannedInvoice,
  rollbackScannedInvoice,
  listExpenses,
  createExpense,
  getAccountingReport,
  getDailyClosingSummary,
  recordDailyClosing,
  exportOrdersCsv,
  exportInventoryCsv,
  exportKhataCsv,
  exportPurchasesCsv,
  adminAiAssistant,
  getMyNotifications,
  getAiStatus,
  listPurchaseOrders,
  createPurchaseOrder,
  approvePurchaseOrder,
  recordSupplierPayment
} from '../controllers/khataSupplierAccountingController.js';
import { protect, requireAdminSession, requireRoles } from '../middleware/authMiddleware.js';
import { authRateLimiter, createPersistentRateLimiter } from '../middleware/securityMiddleware.js';
import { config } from '../config/env.js';

const adminLoginLimiter = createPersistentRateLimiter({
  keyPrefix: 'admin_login',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many portal login attempts. Please wait 15 minutes.'
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.uploadMaxMb * 1024 * 1024 }
});

const router = express.Router();

// Private Shopkeeper Auth Endpoints
router.post('/auth/bootstrap-owner', authRateLimiter, adminLoginLimiter, bootstrapOwnerAccount);
router.post('/auth/login', authRateLimiter, adminLoginLimiter, loginAdminPortal);
router.post('/auth/recovery/request', authRateLimiter, adminLoginLimiter, requestAdminPasswordRecovery);
router.post('/auth/recovery/confirm', authRateLimiter, adminLoginLimiter, confirmAdminPasswordRecovery);

// All routes below require authenticated Private Admin Portal session
router.use(protect, requireAdminSession);

router.post('/auth/2fa/setup', setupAdmin2FA);
router.post('/auth/2fa/enable', enableAdmin2FA);
router.post('/auth/logout-all', revokeAllSessions);

// Dashboard & Settings
router.get('/stats', getAdminDashboardStats);
router.get('/business-readiness', getBusinessReadiness);
router.post('/catalog/transition-live', requireRoles('owner'), transitionCatalogToLive);
router.post('/products/:id/verify-real', adminVerifyRealProduct);
router.get('/settings', getStoreSettings);
router.put('/settings', requireRoles('owner', 'admin'), updateStoreSettings);
router.get('/payment-settings', requireRoles('owner'), getOwnerPaymentSettings);
router.put('/payment-settings', requireRoles('owner'), updateOwnerPaymentSettings);
router.put('/delivery-toggle', toggleDeliveryInstant);
router.get('/notifications', getMyNotifications);

// Products & Categorization
router.get('/products', adminGetProducts);
router.post('/products/categorize-preview', adminCategorizePreview);
router.post('/products/upload-image', upload.single('image'), adminUploadProductImage);
router.post('/products', adminCreateProduct);
router.post('/products/bulk-import', upload.single('file'), adminBulkImportProducts);
router.put('/products/:id', adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

// Orders & Pickup Handover & Refunds
router.get('/orders', adminGetOrders);
router.put('/orders/:id/status', adminUpdateOrderStatus);
router.put('/orders/:id/pack-item', adminTogglePackingItem);
router.post('/orders/:id/verify-pickup', adminVerifyPickupHandover);
router.post('/orders/:id/approve', adminApproveOrder);
router.post('/orders/:id/reject', adminRejectOrder);
router.post('/orders/:id/partial-fulfilment', adminProposePartialFulfilment);
router.post('/orders/:id/remind-pickup', adminRemindPickup);
router.post('/orders/:id/confirm-upi', adminConfirmDirectUpiPayment);
router.post('/orders/:id/refund', adminRefundOrder);

// Inventory & Pricing Engine
router.get('/inventory/analytics', adminInventoryAnalytics);
router.get('/inventory/movements', getInventoryMovements);
router.post('/inventory/adjust', adminAdjustStock);
router.get('/pricing/rules', adminGetPricingRules);
router.post('/pricing/rules', adminCreatePricingRule);
router.get('/pricing/history', adminGetPriceHistory);
router.post('/pricing/history/:id/approve', adminApprovePriceHistory);
router.post('/pricing/history/:id/rollback', adminRollbackPriceHistory);

// Suppliers & Universal AI Invoice Scanner
router.get('/suppliers', listSuppliers);
router.post('/suppliers', createSupplier);
router.put('/suppliers/:id', updateSupplier);
router.post('/suppliers/:id/payments', recordSupplierPayment);
router.get('/purchase-orders', listPurchaseOrders);
router.post('/purchase-orders', createPurchaseOrder);
router.post('/purchase-orders/:id/approve', approvePurchaseOrder);
router.get('/ai-status', getAiStatus);
router.get('/invoices', listSupplierInvoices);
router.post('/invoices/scan', upload.single('file'), scanSupplierInvoice);
router.post('/invoices/:id/apply', applyScannedInvoice);
router.post('/invoices/:id/rollback', rollbackScannedInvoice);

// Digital Khata
router.get('/khata/accounts', getKhataAccounts);
router.get('/khata/:customerId', getCustomerKhataLedger);
router.post('/khata/:customerId/repay', recordKhataRepayment);

// Customer CRM & Staff RBAC
router.get('/customers', adminSearchCustomers);
router.get('/customers/:id', adminGetCustomerDetail);
router.put('/customers/:id', adminUpdateCustomerCrm);
router.post('/customers/:id/block', adminBlockCustomer);
router.get('/staff', requireRoles('owner'), adminListStaff);
router.post('/staff', requireRoles('owner'), adminCreateStaff);
router.put('/staff/:id', requireRoles('owner'), adminUpdateStaffRole);

// Accounting, Expenses, Payments, Coupons, Audit, AI Assistant, Backup
router.get('/expenses', listExpenses);
router.post('/expenses', createExpense);
router.get('/accounting/report', getAccountingReport);
router.get('/accounting/daily-closing', getDailyClosingSummary);
router.post('/accounting/daily-close', recordDailyClosing);
router.get('/accounting/export/orders.csv', exportOrdersCsv);
router.get('/accounting/export/inventory.csv', exportInventoryCsv);
router.get('/accounting/export/khata.csv', exportKhataCsv);
router.get('/accounting/export/purchases.csv', exportPurchasesCsv);
router.get('/payments/reconciliation', adminPaymentReconciliation);
router.get('/coupons', adminManageCoupons);
router.post('/coupons', adminManageCoupons);
router.get('/product-requests', adminGetProductRequests);
router.get('/audit-logs', adminGetAuditLogs);
router.get('/backup/export', requireRoles('owner'), adminExportBackup);
router.post('/backup/restore', requireRoles('owner'), adminRestoreBackup);
router.get('/backup/snapshots', requireRoles('owner'), adminListDiskBackups);
router.post('/backup/run', requireRoles('owner'), adminRunDiskBackup);
router.post('/ai-assistant', adminAiAssistant);

export default router;
