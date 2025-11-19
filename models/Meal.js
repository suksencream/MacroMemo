/**
 * models/Meal.js
 */
const mongoose = require('mongoose');

const MealSchema = new mongoose.Schema({
  meal_name: { type: String, required: true },
  calories: { type: Number, required: true },
  protein_g: { type: Number, required: true },
  carbs_g: { type: Number, required: true },
  fat_g: { type: Number, required: true },
  note: { type: String },
  date: { type: String, required: true }, // YYYY-MM-DD
  created_at: { type: Date, default: () => new Date() }
});

module.exports = mongoose.models.Meal || mongoose.model('Meal', MealSchema);
