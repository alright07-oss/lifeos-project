const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const notesService = require('./notes.service');

const createNote = asyncHandler(async (req, res) => {
  const note = await notesService.createNote(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Note created successfully',
    data: { note },
  });
});

const listNotes = asyncHandler(async (req, res) => {
  const result = await notesService.listNotes(req.user.id, req.query);
  return sendSuccess(res, {
    message: 'Notes fetched successfully',
    data: { notes: result.items },
    meta: result.meta,
  });
});

const getNote = asyncHandler(async (req, res) => {
  const note = await notesService.getNoteById(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Note fetched successfully',
    data: { note },
  });
});

const updateNote = asyncHandler(async (req, res) => {
  const note = await notesService.updateNote(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Note saved successfully',
    data: { note },
  });
});

const deleteNote = asyncHandler(async (req, res) => {
  await notesService.deleteNote(req.user.id, req.params.id);
  return sendSuccess(res, {
    message: 'Note deleted successfully',
    data: {},
  });
});

module.exports = {
  createNote,
  listNotes,
  getNote,
  updateNote,
  deleteNote,
};
