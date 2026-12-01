import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import {
  generateChatResponse,
  generateChatStream,
  generateConversationTitle,
  extractGroundingMetadata,
  resolveModel,
} from '../services/geminiService.js';

async function resolveConversation(userId, conversationId, model) {
  if (conversationId) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      const err = new Error('Invalid conversation ID.');
      err.statusCode = 400;
      throw err;
    }
    const existing = await Conversation.findOne({ _id: conversationId, userId });
    if (!existing) {
      const err = new Error('Conversation not found.');
      err.statusCode = 404;
      throw err;
    }
    return existing;
  }

  return Conversation.create({
    userId,
    title: 'New Conversation',
    model: resolveModel(model),
    messages: [],
  });
}

/**
 * POST /api/ai/chat (Non-streaming)
 */
export const chat = async (req, res, next) => {
  try {
    const { conversationId, message, model, regenerate } = req.body;

    if (!regenerate && (!message || !message.trim())) {
      res.status(400);
      throw new Error('Message content is required.');
    }

    const conversation = await resolveConversation(req.user._id, conversationId, model);
    const targetModel = resolveModel(model || conversation.model);

    let promptToUse = message?.trim();
    let history = [...conversation.messages];

    if (regenerate) {
      if (history.length > 0 && history[history.length - 1].role === 'assistant') {
        conversation.messages.pop();
        history.pop();
      }
      const lastUserMsg = history[history.length - 1];
      if (!lastUserMsg || lastUserMsg.role !== 'user') {
        res.status(400);
        throw new Error('No user message found to regenerate.');
      }
      promptToUse = lastUserMsg.content;
      history = history.slice(0, -1);
    } else {
      conversation.messages.push({
        role: 'user',
        content: promptToUse,
        model: targetModel,
      });
    }

    const isFirstTurn = conversation.messages.length === 1;

    const {
      text,
      grounded,
      groundingVerified,
      detectionReason,
      sources,
      searchQueries,
    } = await generateChatResponse({
      history: history.slice(-24),
      message: promptToUse,
      model: targetModel,
    });

    conversation.messages.push({
      role: 'assistant',
      content: text,
      model: targetModel,
      metadata: {
        grounded,
        groundingVerified,
        detectionReason,
        sources,
        searchQueries,
      },
    });
    conversation.model = targetModel;

    if (isFirstTurn && conversation.title === 'New Conversation') {
      conversation.title = await generateConversationTitle(promptToUse);
    }

    await conversation.save();

    res.json({
      success: true,
      conversationId: conversation._id,
      title: conversation.title,
      message: conversation.messages[conversation.messages.length - 1],
      conversation,
    });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    next(error);
  }
};

/**
 * POST /api/ai/stream (Server-Sent Events streaming with Google Search Grounding)
 */
export const streamChat = async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event, data) => {
    if (!res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  try {
    const { conversationId, message, model, regenerate } = req.body;

    if (!regenerate && (!message || !message.trim())) {
      sendEvent('error', { message: 'Message content is required.' });
      return res.end();
    }

    const conversation = await resolveConversation(req.user._id, conversationId, model);
    const targetModel = resolveModel(model || conversation.model);

    let promptToUse = message?.trim();
    let history = [...conversation.messages];

    if (regenerate) {
      if (history.length > 0 && history[history.length - 1].role === 'assistant') {
        conversation.messages.pop();
        history.pop();
      }
      const lastUserMsg = history[history.length - 1];
      if (!lastUserMsg || lastUserMsg.role !== 'user') {
        sendEvent('error', { message: 'No user message found to regenerate.' });
        return res.end();
      }
      promptToUse = lastUserMsg.content;
      history = history.slice(0, -1);
    } else {
      conversation.messages.push({
        role: 'user',
        content: promptToUse,
        model: targetModel,
      });
    }

    const isFirstTurn = conversation.messages.length === 1;
    conversation.model = targetModel;
    await conversation.save();

    const { stream, grounded, reason } = await generateChatStream({
      history: history.slice(-24),
      message: promptToUse,
      model: targetModel,
    });

    sendEvent('meta', {
      conversationId: conversation._id,
      title: conversation.title,
      model: targetModel,
      grounded,
      detectionReason: reason,
    });

    let fullText = '';
    const sourceMap = new Map();
    const querySet = new Set();

    for await (const chunk of stream) {
      if (clientClosed) break;

      const delta = chunk.text || '';
      if (delta) {
        fullText += delta;
        sendEvent('chunk', { text: delta });
      }

      // Collect grounding metadata as it arrives in stream chunks
      if (grounded) {
        const { sources, searchQueries } = extractGroundingMetadata(chunk);
        for (const q of searchQueries) querySet.add(q);
        for (const s of sources) {
          if (!sourceMap.has(s.url)) {
            sourceMap.set(s.url, s);
          }
        }
      }
    }

    const finalSources = Array.from(sourceMap.values())
      .sort((a, b) => Number(b.isOfficial) - Number(a.isOfficial))
      .slice(0, 8);
    const finalQueries = Array.from(querySet);
    const groundingVerified =
      grounded && (finalSources.length > 0 || finalQueries.length > 0);

    if (fullText.trim()) {
      conversation.messages.push({
        role: 'assistant',
        content: fullText,
        model: targetModel,
        metadata: {
          grounded,
          groundingVerified,
          detectionReason: reason,
          sources: finalSources,
          searchQueries: finalQueries,
        },
      });

      if (isFirstTurn && conversation.title === 'New Conversation') {
        conversation.title = await generateConversationTitle(promptToUse);
      }

      await conversation.save();
    }

    const savedAssistantMsg =
      conversation.messages[conversation.messages.length - 1];

    sendEvent('done', {
      conversationId: conversation._id,
      title: conversation.title,
      message: savedAssistantMsg,
    });
    res.end();
  } catch (error) {
    console.error('Gemini Streaming Error:', error);
    const friendlyMessage =
      error?.status === 429
        ? 'Rate limit reached on Gemini API. Please wait a moment and try again.'
        : error?.message || 'Failed to generate AI response.';
    sendEvent('error', { message: friendlyMessage });
    res.end();
  }
};
