import express from 'express';
import { chat, streamChat } from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/chat', chat);
router.post('/stream', streamChat);

export default router;
