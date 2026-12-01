import User from '../models/User.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { KhataLedgerEntry } from '../models/Khata.js';
import { Supplier, SupplierInvoice, PurchaseOrder } from '../models/Supplier.js';
import { Expense, NotificationLog, PosShift } from '../models/Operations.js';
import { PaymentTransaction } from '../models/Payment.js';
import { getInventoryAnalytics } from '../services/inventoryService.js';
import {
  processSupplierDocument,
  applyInvoiceToInventory,
  rollbackInvoiceApplication,
  runImageOcr
} from '../services/invoiceScannerService.js';
import {
  runCustomerShoppingAssistant,
  runShopkeeperBusinessAssistant
} from '../services/aiAssistantService.js';
import { extractStructuredDocumentWithAI, getAiProviderStatus } from '../services/aiProviderAdapter.js';
import { recordAudit } from '../services/auditService.js';

// ─── DIGITAL KHATA (APPEND-ONLY LEDGER) ─────────────────────────────────────

export const getKhataAccounts = async (_req, res) => {
  const customers = await User.find({
    $or: [{ khataApproved: true }, { khataBalancePaise: { $gt: 0 } }]
  })
    .select('name phone customerCode khataApproved khataCreditLimitPaise khataBalancePaise khataDueDate')
    .sort({ khataBalancePaise: -1 });
  res.json(customers);
};

export const getMyKhataStatement = async (req, res) => {
  const user = await User.findById(req.user._id).select('khataApproved khataCreditLimitPaise khataBalancePaise khataDueDate');
  const entries = await KhataLedgerEntry.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ account: user, entries });
};

export const getCustomerKhataLedger = async (req, res) => {
  const customer = await User.findById(req.params.customerId).select('name phone customerCode khataApproved khataCreditLimitPaise khataBalancePaise khataDueDate');
  if (!customer) return res.status(404).json({ message: 'Customer not found' });
  const entries = await KhataLedgerEntry.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(200);
  res.json({ customer, entries });
};

export const recordKhataRepayment = async (req, res) => {
  try {
    const { amountPaise, method = 'repayment_cash', note = '', idempotencyKey = null } = req.body;
    const amt = Math.round(Number(amountPaise));
    if (!amt || amt <= 0) return res.status(400).json({ message: 'Repayment amount must be positive' });

    if (idempotencyKey) {
      const existing = await KhataLedgerEntry.findOne({ idempotencyKey });
      if (existing) return res.json(existing);
    }

    const customer = await User.findByIdAndUpdate(
      req.params.customerId,
      { $inc: { khataBalancePaise: -amt } },
      { new: true }
    );
    if (!customer) return res.status(404).json({ message: 'Customer not found' });

    const entry = await KhataLedgerEntry.create({
      accountType: 'customer',
      customer: customer._id,
      entryType: method === 'repayment_online' ? 'repayment_online' : 'repayment_cash',
      amountPaise: amt,
      direction: 'credit',
      balanceAfterPaise: customer.khataBalancePaise,
      note: note || 'Khata repayment received',
      recordedBy: req.user._id,
      idempotencyKey: idempotencyKey || undefined
    });

    await recordAudit({
      actor: req.user,
      action: 'khata_repayment_recorded',
      entityType: 'KhataLedgerEntry',
      entityId: entry._id,
      after: { customerId: customer._id, amountPaise: amt, balanceAfterPaise: customer.khataBalancePaise },
      req
    });

    res.status(201).json({ entry, balanceAfterPaise: customer.khataBalancePaise });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ─── SUPPLIERS & UNIVERSAL INVOICE SCANNER ───────────────────────────────────

export const listSuppliers = async (_req, res) => {
  const suppliers = await Supplier.find({ isActive: true }).sort({ name: 1 });
  res.json(suppliers);
};

export const createSupplier = async (req, res) => {
  const supplier = await Supplier.create(req.body);
  res.status(201).json(supplier);
};

export const updateSupplier = async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
  res.json(supplier);
};

export const listSupplierInvoices = async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const invoices = await SupplierInvoice.find(filter).populate('supplier', 'name phone').sort({ createdAt: -1 }).limit(100);
  res.json(invoices);
};

export const scanSupplierInvoice = async (req, res) => {
  try {
    const rawDocType = req.body.documentType || 'kachha_bill';
    const normalizedDocType = rawDocType === 'pakka_gst' ? 'gst_invoice' : rawDocType;
    const invoice = await processSupplierDocument({
      documentType: normalizedDocType,
      rawText: req.body.rawText || '',
      fileBuffer: req.file?.buffer || null,
      fileName: req.file?.originalname || '',
      mimeType: req.file?.mimetype || 'image/jpeg',
      supplierId: req.body.supplierId || null,
      supplierNameRaw: req.body.supplierName || '',
      invoiceNumber: req.body.invoiceNumber || '',
      invoiceDate: req.body.invoiceDate ? new Date(req.body.invoiceDate) : null,
      transportCostPaise: Math.round(Number(req.body.transportCostPaise) || 0),
      structuredItems: req.body.items || null,
      actorId: req.user._id
    });

    await recordAudit({
      actor: req.user,
      action: 'supplier_invoice_scanned',
      entityType: 'SupplierInvoice',
      entityId: invoice._id,
      after: { status: invoice.status, itemCount: invoice.items.length, duplicateOf: invoice.duplicateOf },
      req
    });

    res.status(201).json(invoice);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const applyScannedInvoice = async (req, res) => {
  try {
    const invoice = await applyInvoiceToInventory(req.params.id, {
      lineOverrides: req.body.lineOverrides || {},
      createMissingProducts: req.body.createMissingProducts !== false,
      applyPricing: req.body.applyPricing !== false,
      allowDuplicateOverride: Boolean(req.body.allowDuplicateOverride),
      actorId: req.user._id
    });
    await recordAudit({ actor: req.user, action: 'supplier_invoice_applied', entityType: 'SupplierInvoice', entityId: invoice._id, req });
    res.json(invoice);
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};

export const rollbackScannedInvoice = async (req, res) => {
  try {
    const invoice = await rollbackInvoiceApplication(req.params.id, req.user._id);
    await recordAudit({ actor: req.user, action: 'supplier_invoice_rolled_back', entityType: 'SupplierInvoice', entityId: invoice._id, req });
    res.json(invoice);
  } catch (error) {
    res.status(error.statusCode || 400).json({ message: error.message });
  }
};

// ─── EXPENSES & DETERMINISTIC ACCOUNTING / P&L / EXPORTS ─────────────────────

export const listExpenses = async (_req, res) => {
  res.json(await Expense.find({}).sort({ incurredAt: -1 }).limit(100));
};

export const createExpense = async (req, res) => {
  try {
    const expense = await Expense.create({ ...req.body, recordedBy: req.user._id });
    await recordAudit({ actor: req.user, action: 'expense_recorded', entityType: 'Expense', entityId: expense._id, req });
    res.status(201).json(expense);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getAccountingReport = async (req, res) => {
  try {
    const { from, to } = req.query;
    const dateFilter = {};
    if (from || to) {
      dateFilter.createdAt = {};
      if (from) dateFilter.createdAt.$gte = new Date(from);
      if (to) dateFilter.createdAt.$lte = new Date(to);
    }

    const [orders, expenses, inventory, suppliers, debtors, settlements] = await Promise.all([
      Order.find({ ...dateFilter, fulfillmentStatus: { $ne: 'cancelled' } }).lean(),
      Expense.find(from || to ? { incurredAt: dateFilter.createdAt } : {}).lean(),
      getInventoryAnalytics(),
      Supplier.find({ isActive: true }).select('name outstandingBalancePaise').lean(),
      User.find({ khataBalancePaise: { $gt: 0 } }).select('name khataBalancePaise').lean(),
      PaymentTransaction.find({ status: 'captured' }).select('amountPaise settlementStatus gateway').lean()
    ]);

    let onlineSalesPaise = 0;
    let posSalesPaise = 0;
    let pickupSalesPaise = 0;
    let deliverySalesPaise = 0;
    let cashSalesPaise = 0;
    let digitalSalesPaise = 0;
    let khataSalesPaise = 0;
    let cogsPaise = 0;
    let discountsPaise = 0;
    let refundsPaise = 0;

    const categorySalesMap = {};

    for (const o of orders) {
      const total = o.pricing?.totalPayablePaise || 0;
      if (o.source === 'pos') posSalesPaise += total;
      else onlineSalesPaise += total;

      if (o.fulfillmentType === 'pickup') pickupSalesPaise += total;
      else if (o.fulfillmentType === 'delivery') deliverySalesPaise += total;

      if (['cash', 'pay_at_store', 'cod'].includes(o.paymentMethod)) cashSalesPaise += total;
      else if (o.paymentMethod === 'khata') khataSalesPaise += total;
      else digitalSalesPaise += total;

      discountsPaise += (o.pricing?.couponDiscountPaise || 0) + (o.pricing?.loyaltyDiscountPaise || 0);
      refundsPaise += o.pricing?.refundedAmountPaise || 0;

      for (const it of o.orderItems || []) {
        cogsPaise += it.costSnapshotPaise || 0;
        categorySalesMap[it.category] = (categorySalesMap[it.category] || 0) + (it.lineTotalPaise || 0);
      }
    }

    const grossRevenuePaise = onlineSalesPaise + posSalesPaise;
    const netRevenuePaise = grossRevenuePaise - refundsPaise;
    const grossProfitPaise = netRevenuePaise - cogsPaise;
    const totalExpensesPaise = expenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
    const netProfitEstimatePaise = grossProfitPaise - totalExpensesPaise;

    res.json({
      revenue: {
        grossRevenuePaise,
        refundsPaise,
        netRevenuePaise,
        onlineSalesPaise,
        posSalesPaise,
        pickupSalesPaise,
        deliverySalesPaise,
        cashSalesPaise,
        digitalSalesPaise,
        khataSalesPaise,
        discountsPaise
      },
      profitability: {
        cogsPaise,
        grossProfitPaise,
        totalExpensesPaise,
        netProfitEstimatePaise
      },
      balances: {
        inventoryValuationPaise: inventory.totalValuationPaise,
        customerKhataReceivablePaise: debtors.reduce((s, d) => s + d.khataBalancePaise, 0),
        supplierPayablePaise: suppliers.reduce((s, sup) => s + (sup.outstandingBalancePaise || 0), 0),
        gatewayPendingSettlementPaise: settlements
          .filter((t) => t.settlementStatus === 'pending')
          .reduce((s, t) => s + t.amountPaise, 0)
      },
      categorySales: Object.entries(categorySalesMap).map(([category, amountPaise]) => ({ category, amountPaise })),
      ordersCount: orders.length
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const exportOrdersCsv = async (_req, res) => {
  const orders = await Order.find({}).populate('customer', 'name phone').sort({ createdAt: -1 }).limit(1000).lean();
  const header = 'OrderNumber,Date,Channel,Fulfillment,Status,PaymentMethod,PaymentStatus,TotalINR\n';
  const rows = orders
    .map((o) =>
      [
        o.orderNumber,
        new Date(o.createdAt).toISOString(),
        o.source,
        o.fulfillmentType,
        o.fulfillmentStatus,
        o.paymentMethod,
        o.paymentStatus,
        ((o.pricing?.totalPayablePaise || 0) / 100).toFixed(2)
      ].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="khushi-kirana-orders.csv"');
  res.send(header + rows);
};

// ─── AI ASSISTANTS & NOTIFICATIONS ───────────────────────────────────────────

export const customerAiAssistant = async (req, res) => {
  try {
    const result = await runCustomerShoppingAssistant({
      query: req.body.query,
      budgetRupees: req.body.budgetRupees,
      userId: req.user?._id || null
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const adminAiAssistant = async (req, res) => {
  try {
    const result = await runShopkeeperBusinessAssistant({ question: req.body.question });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyNotifications = async (req, res) => {
  const filter = ['owner', 'admin', 'staff', 'cashier', 'inventory_manager'].includes(req.user.role) && req.authClaims?.adm
    ? { $or: [{ recipient: req.user._id }, { recipientRole: 'shopkeeper' }] }
    : { recipient: req.user._id };

  const list = await NotificationLog.find(filter).sort({ createdAt: -1 }).limit(40);
  res.json(list);
};

export const getAiStatus = async (_req, res) => {
  res.json(getAiProviderStatus());
};

export const scanCustomerShoppingList = async (req, res) => {
  try {
    let queryText = req.body.text || '';
    if (!queryText && req.file?.buffer) {
      const aiRes = await extractStructuredDocumentWithAI({
        imageBuffer: req.file.buffer,
        mimeType: req.file.mimetype || 'image/jpeg',
        task: 'shopping_list'
      });
      if (aiRes?.parsed?.items?.length) {
        queryText = aiRes.parsed.items
          .filter((i) => !i.needsReview && i.name)
          .map((i) => `${i.quantity || 1} ${i.unit || ''} ${i.name}`)
          .join(', ');
      } else {
        queryText = await runImageOcr(req.file.buffer);
      }
    }
    const result = await runCustomerShoppingAssistant({
      query: queryText,
      userId: req.user?._id || null
    });
    res.json({ extractedText: queryText, ...result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const listPurchaseOrders = async (_req, res) => {
  const list = await PurchaseOrder.find({}).populate('supplier', 'name phone').sort({ createdAt: -1 }).limit(50);
  res.json(list);
};

export const createPurchaseOrder = async (req, res) => {
  const { supplier, items = [] } = req.body;
  const expectedTotalPaise = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.expectedRatePaise) || 0), 0);
  const po = await PurchaseOrder.create({
    supplier,
    items,
    expectedTotalPaise,
    status: 'draft',
    createdBy: req.user._id
  });
  res.status(201).json(po);
};

export const approvePurchaseOrder = async (req, res) => {
  const po = await PurchaseOrder.findByIdAndUpdate(
    req.params.id,
    { status: 'approved', approvedBy: req.user._id },
    { new: true }
  );
  if (!po) return res.status(404).json({ message: 'Purchase order not found' });
  res.json(po);
};

export const recordSupplierPayment = async (req, res) => {
  const amountPaise = Math.round(Number(req.body.amountPaise) || 0);
  if (amountPaise <= 0) return res.status(400).json({ message: 'Payment amount must be positive' });

  const supplier = await Supplier.findByIdAndUpdate(
    req.params.id,
    { $inc: { outstandingBalancePaise: -amountPaise } },
    { new: true }
  );
  if (!supplier) return res.status(404).json({ message: 'Supplier not found' });

  await KhataLedgerEntry.create({
    accountType: 'supplier',
    supplier: supplier._id,
    entryType: 'supplier_payment',
    amountPaise,
    direction: 'credit',
    balanceAfterPaise: supplier.outstandingBalancePaise,
    note: req.body.note || 'Supplier payment recorded',
    recordedBy: req.user._id
  });
  res.json(supplier);
};

function csvSafeCell(value) {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${safe}"`;
}

export const getDailyClosingSummary = async (req, res) => {
  try {
    const dateStr = String(req.query.date || new Date().toISOString().slice(0, 10));
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const [orders, expenses, khataRepayments, openShifts, closedShifts] = await Promise.all([
      Order.find({ createdAt: { $gte: dayStart, $lt: dayEnd }, fulfillmentStatus: { $ne: 'cancelled' } }).lean(),
      Expense.find({ incurredAt: { $gte: dayStart, $lt: dayEnd } }).lean(),
      KhataLedgerEntry.find({
        createdAt: { $gte: dayStart, $lt: dayEnd },
        entryType: 'repayment'
      }).lean(),
      PosShift.find({ status: 'open' }).populate('cashier', 'name role').lean(),
      PosShift.find({ closedAt: { $gte: dayStart, $lt: dayEnd }, status: 'closed' }).populate('cashier', 'name role').sort({ closedAt: -1 }).lean()
    ]);

    let cashPaise = 0;
    let directUpiPaidPaise = 0;
    let directUpiPendingPaise = 0;
    let razorpayPaidPaise = 0;
    let counterUpiPaise = 0;
    let khataBilledPaise = 0;
    let unpaidCounterPaise = 0;
    let refundsPaise = 0;

    for (const o of orders) {
      const total = o.pricing?.totalPayablePaise || 0;
      refundsPaise += o.pricing?.refundedAmountPaise || 0;
      if (o.paymentMethod === 'khata') {
        khataBilledPaise += total;
      } else if (o.paymentMethod === 'split' && Array.isArray(o.splitPayments)) {
        for (const sp of o.splitPayments) {
          if (sp.method === 'cash') cashPaise += sp.amountPaise || 0;
          else if (sp.method === 'upi') counterUpiPaise += sp.amountPaise || 0;
          else if (sp.method === 'khata') khataBilledPaise += sp.amountPaise || 0;
          else if (sp.method === 'razorpay') razorpayPaidPaise += sp.amountPaise || 0;
        }
      } else if (o.paymentMethod === 'upi_direct') {
        if (o.paymentStatus === 'paid') directUpiPaidPaise += total;
        else directUpiPendingPaise += total;
      } else if (o.paymentMethod === 'razorpay') {
        if (o.paymentStatus === 'paid') razorpayPaidPaise += total;
      } else if (o.paymentMethod === 'upi') {
        if (o.paymentStatus === 'paid') counterUpiPaise += total;
        else unpaidCounterPaise += total;
      } else if (o.paymentStatus === 'paid') {
        cashPaise += total;
      } else {
        unpaidCounterPaise += total;
      }
    }

    const cashExpensesPaise = expenses.filter((e) => e.paymentMode === 'cash').reduce((s, e) => s + (e.amountPaise || 0), 0);
    const totalExpensesPaise = expenses.reduce((s, e) => s + (e.amountPaise || 0), 0);
    const khataRepaymentsCollectedPaise = khataRepayments.reduce((s, k) => s + (k.amountPaise || 0), 0);
    const openingCashPaise = openShifts.reduce((s, sh) => s + (sh.openingCashPaise || 0), 0);
    const expectedDrawerCashPaise = openingCashPaise + cashPaise + khataRepaymentsCollectedPaise - cashExpensesPaise - refundsPaise;

    res.json({
      date: dateStr,
      ordersCount: orders.length,
      breakdown: {
        cashPaise,
        counterUpiPaise,
        directUpiPaidPaise,
        directUpiPendingPaise,
        razorpayPaidPaise,
        khataBilledPaise,
        unpaidCounterPaise,
        khataRepaymentsCollectedPaise,
        cashExpensesPaise,
        totalExpensesPaise,
        refundsPaise,
        openingCashPaise,
        expectedDrawerCashPaise
      },
      openShifts,
      closedShifts
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const recordDailyClosing = async (req, res) => {
  try {
    const actualDrawerCashPaise = Math.max(0, Math.round(Number(req.body.actualDrawerCashPaise ?? 0)));
    const expectedDrawerCashPaise = Math.round(Number(req.body.expectedDrawerCashPaise ?? actualDrawerCashPaise));
    const notes = String(req.body.notes || '').trim();
    const variancePaise = actualDrawerCashPaise - expectedDrawerCashPaise;

    // Close any open shift for current user if present
    const openShift = await PosShift.findOne({ cashier: req.user._id, status: 'open' });
    if (openShift) {
      openShift.closedAt = new Date();
      openShift.expectedClosingCashPaise = expectedDrawerCashPaise;
      openShift.actualClosingCashPaise = actualDrawerCashPaise;
      openShift.notes = notes;
      openShift.status = 'closed';
      await openShift.save();
    }

    await recordAudit({
      actor: req.user,
      action: 'daily_closing_recorded',
      entityType: 'DailyClosing',
      entityId: new Date().toISOString().slice(0, 10),
      after: {
        expectedDrawerCashPaise,
        actualDrawerCashPaise,
        variancePaise,
        notes
      },
      req
    });

    res.status(201).json({
      recordedAt: new Date().toISOString(),
      expectedDrawerCashPaise,
      actualDrawerCashPaise,
      variancePaise,
      notes,
      shiftClosed: Boolean(openShift)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const exportInventoryCsv = async (_req, res) => {
  const products = await Product.find({ isArchived: { $ne: true } }).sort({ category: 1, name: 1 }).limit(2000).lean();
  const header = 'SKU,Name,Category,Brand,BaseUnit,StockBaseQty,LowStockThreshold,PurchaseCostINR,MRP_INR,SellingPriceINR,VerifiedReal\n';
  const rows = products.map((p) => [
    csvSafeCell(p.sku),
    csvSafeCell(p.name),
    csvSafeCell(p.category),
    csvSafeCell(p.brand || ''),
    csvSafeCell(p.baseUnit),
    p.stockBaseQty ?? 0,
    p.lowStockThresholdBaseQty ?? 0,
    ((p.purchaseCostPaise || 0) / 100).toFixed(2),
    ((p.mrpPaise || 0) / 100).toFixed(2),
    ((p.sellingPricePaise || 0) / 100).toFixed(2),
    p.isVerifiedRealInventory ? 'YES' : 'SAMPLE'
  ].join(',')).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="khushi-kirana-inventory.csv"');
  res.send(header + rows);
};

export const exportKhataCsv = async (_req, res) => {
  const entries = await KhataLedgerEntry.find({})
    .populate('customer', 'name phone customerCode')
    .populate('supplier', 'name phone')
    .sort({ createdAt: -1 })
    .limit(2000)
    .lean();
  const header = 'Date,AccountType,PartyName,PartyPhone,EntryType,Direction,AmountINR,BalanceAfterINR,Note\n';
  const rows = entries.map((e) => [
    new Date(e.createdAt).toISOString(),
    csvSafeCell(e.accountType),
    csvSafeCell(e.customer?.name || e.supplier?.name || ''),
    csvSafeCell(e.customer?.phone || e.supplier?.phone || ''),
    csvSafeCell(e.entryType),
    csvSafeCell(e.direction),
    ((e.amountPaise || 0) / 100).toFixed(2),
    ((e.balanceAfterPaise || 0) / 100).toFixed(2),
    csvSafeCell(e.note || '')
  ].join(',')).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="khushi-kirana-khata.csv"');
  res.send(header + rows);
};

export const exportPurchasesCsv = async (_req, res) => {
  const [invoices, pos] = await Promise.all([
    SupplierInvoice.find({}).populate('supplier', 'name phone').sort({ createdAt: -1 }).limit(1000).lean(),
    PurchaseOrder.find({}).populate('supplier', 'name phone').sort({ createdAt: -1 }).limit(500).lean()
  ]);
  const header = 'Type,Date,ReferenceNumber,Supplier,Status,TotalINR,ItemsCount\n';
  const invRows = invoices.map((inv) => [
    'Invoice',
    new Date(inv.createdAt).toISOString(),
    csvSafeCell(inv.invoiceNumber || inv._id),
    csvSafeCell(inv.supplier?.name || inv.supplierNameRaw || ''),
    csvSafeCell(inv.status),
    ((inv.totalAmountPaise || 0) / 100).toFixed(2),
    (inv.lineItems || []).length
  ].join(','));
  const poRows = pos.map((po) => [
    'PurchaseOrder',
    new Date(po.createdAt).toISOString(),
    csvSafeCell(po._id),
    csvSafeCell(po.supplier?.name || ''),
    csvSafeCell(po.status),
    ((po.expectedTotalPaise || 0) / 100).toFixed(2),
    (po.items || []).length
  ].join(','));

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="khushi-kirana-purchases.csv"');
  res.send(header + [...invRows, ...poRows].join('\n'));
};
