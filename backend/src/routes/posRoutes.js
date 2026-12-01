import express from 'express';
import {
  openPosShift,
  getCurrentPosShift,
  closePosShift,
  createPosSale,
  syncOfflinePosSales,
  processPosReturn
} from '../controllers/posController.js';
import { protect, requireAdminSession } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, requireAdminSession);

router.get('/shift/current', getCurrentPosShift);
router.post('/shift/open', openPosShift);
router.post('/shift/close', closePosShift);
router.post('/sales', createPosSale);
router.post('/sales/sync-offline', syncOfflinePosSales);
router.post('/returns', processPosReturn);

export default router;
