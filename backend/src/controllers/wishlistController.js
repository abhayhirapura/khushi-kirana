import Wishlist from '../models/Wishlist.js';
import Product from '../models/Product.js';

export const getWishlist = async (req, res) => {
  try {
    let wishlist = await Wishlist.findOne({ user: req.user._id }).populate('products');
    if (!wishlist) wishlist = await Wishlist.create({ user: req.user._id, products: [] });
    res.json({
      _id: wishlist._id,
      products: (wishlist.products || []).map((p) => Product.toCustomerDTO(p))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addToWishlist = async (req, res) => {
  try {
    let wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) wishlist = new Wishlist({ user: req.user._id, products: [] });

    if (!wishlist.products.some((id) => id.toString() === req.body.productId)) {
      wishlist.products.push(req.body.productId);
      await wishlist.save();
    }
    const populated = await Wishlist.findOne({ user: req.user._id }).populate('products');
    res.json({ products: (populated.products || []).map((p) => Product.toCustomerDTO(p)) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const removeFromWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({ user: req.user._id });
    if (!wishlist) return res.status(404).json({ message: 'Wishlist not found' });
    wishlist.products = wishlist.products.filter((id) => id.toString() !== req.params.productId);
    await wishlist.save();
    const populated = await Wishlist.findOne({ user: req.user._id }).populate('products');
    res.json({ products: (populated.products || []).map((p) => Product.toCustomerDTO(p)) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
