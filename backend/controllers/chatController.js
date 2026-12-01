import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';

export const getChats = async (req, res, next) => {
  try {
    const { search } = req.query;
    const query = { userId: req.user._id };

    if (search && search.trim()) {
      query.title = { $regex: search.trim(), $options: 'i' };
    }

    const chats = await Conversation.find(query)
      .select('title model updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .limit(100);

    res.json({
      success: true,
      chats,
    });
  } catch (error) {
    next(error);
  }
};

export const createChat = async (req, res, next) => {
  try {
    const { title, model } = req.body || {};
    const chat = await Conversation.create({
      userId: req.user._id,
      title: title?.trim() || 'New Conversation',
      model: model || 'gemini-2.5-flash',
      messages: [],
    });

    res.status(201).json({
      success: true,
      chat,
    });
  } catch (error) {
    next(error);
  }
};

export const getChatById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid conversation ID.');
    }

    const chat = await Conversation.findOne({ _id: id, userId: req.user._id });
    if (!chat) {
      res.status(404);
      throw new Error('Conversation not found.');
    }

    res.json({
      success: true,
      chat,
    });
  } catch (error) {
    next(error);
  }
};

export const updateChat = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, model } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid conversation ID.');
    }

    const updateFields = {};
    if (typeof title === 'string' && title.trim()) {
      updateFields.title = title.trim().slice(0, 120);
    }
    if (typeof model === 'string' && model.trim()) {
      updateFields.model = model.trim();
    }

    const chat = await Conversation.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: updateFields },
      { new: true }
    );

    if (!chat) {
      res.status(404);
      throw new Error('Conversation not found.');
    }

    res.json({
      success: true,
      chat,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteChat = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid conversation ID.');
    }

    const chat = await Conversation.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!chat) {
      res.status(404);
      throw new Error('Conversation not found.');
    }

    res.json({
      success: true,
      message: 'Conversation deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
