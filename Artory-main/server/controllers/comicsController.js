const Comic = require('../models/Comic');

const createComic = async (req, res) => {
  try {
    const { title, description, genre } = req.body;
    const images = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    const coverImage = images.length > 0 ? images[0] : '';
    const comic = await Comic.create({ title, description, genre, coverImage, images, creator: req.user._id });
    res.status(201).json(comic);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const getAllComics = async (req, res) => {
  try {
    const comics = await Comic.find().sort({ createdAt: -1 }).populate('creator', 'username profileImage');
    res.json(comics);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const getComicById = async (req, res) => {
  try {
    const comic = await Comic.findById(req.params.id).populate('creator', 'username profileImage');
    if (!comic) return res.status(404).json({ message: 'Not found' });
    res.json(comic);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const likeComic = async (req, res) => {
  try {
    const comic = await Comic.findById(req.params.id);
    if (!comic) return res.status(404).json({ message: 'Not found' });

    const userId = req.user._id.toString();
    const liked = (comic.likes || []).some(id => id.toString() === userId);
    const updateOp = liked
      ? { $pull: { likes: req.user._id } }
      : { $addToSet: { likes: req.user._id } };

    let updated = await Comic.findByIdAndUpdate(req.params.id, updateOp, { new: true });
    const uniqueLikes = [...new Set((updated?.likes || []).map(id => id.toString()))];
    if (updated && uniqueLikes.length !== (updated.likes || []).length) {
      updated = await Comic.findByIdAndUpdate(req.params.id, { $set: { likes: uniqueLikes } }, { new: true });
    }

    res.json({ likes: uniqueLikes.length, liked: !liked, likesIds: uniqueLikes });
  } catch (err) { res.status(500).json({ message: err.message }); }
};
const deleteComic = async (req, res) => {
  try {
    const comic = await Comic.findById(req.params.id);
    if (!comic) return res.status(404).json({ message: 'Not found' });
    if (comic.creator.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await comic.deleteOne();
    res.json({ message: 'Comic deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

module.exports = { createComic, getAllComics, getComicById, likeComic, deleteComic };
