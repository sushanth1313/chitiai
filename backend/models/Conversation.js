import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true },
    url: { type: String, trim: true, required: true },
    domain: { type: String, trim: true },
    isOfficial: { type: Boolean, default: false },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    model: {
      type: String,
      default: 'gemini-2.5-flash',
    },
    // Extensible metadata for web grounding, provider fallback, PDF/RAG, Voice, etc.
    metadata: {
      provider: { type: String, enum: ['gemini', 'groq'], default: 'gemini' },
      fallbackUsed: { type: Boolean, default: false },
      grounded: { type: Boolean, default: false },
      groundingVerified: { type: Boolean, default: false },
      detectionReason: { type: String, default: '' },
      searchQueries: [String],
      sources: [sourceSchema],
      attachments: [
        {
          name: String,
          mimeType: String,
          size: Number,
        },
      ],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Conversation',
      trim: true,
      maxlength: 120,
    },
    model: {
      type: String,
      default: 'gemini-2.5-flash',
    },
    messages: [messageSchema],
  },
  { timestamps: true }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });
conversationSchema.index({ userId: 1, title: 'text' });

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
