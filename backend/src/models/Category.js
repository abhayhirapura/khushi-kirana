import mongoose from 'mongoose';
import { ALLOWED_CATEGORIES } from '@khushi/shared';

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    enum: ALLOWED_CATEGORIES
  },
  nameHi: { type: String, required: true },
  nameGu: { type: String, required: true },
  nameHinglish: { type: String, required: true },
  subcategories: [{ type: String }],
  image: { type: String, required: true },
  sortOrder: { type: Number, default: 0 }
}, {
  timestamps: true
});

const Category = mongoose.model('Category', categorySchema);
export default Category;
