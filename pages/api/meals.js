/**
 * pages/api/meals.js
 * POST /api/meals  { meal }
 * GET  /api/meals?date=YYYY-MM-DD
 */
const connectToDatabase = require('../../lib/mongodb');
const Meal = require('../../models/Meal');
// Import both normalizeMeal and estimateNutrition from lib/groq
const { estimateNutrition, normalizeMeal } = require('../../lib/groq');

export default async function handler(req, res) {
  await connectToDatabase();

  if (req.method === 'POST') {
    const { meal } = req.body;
    if (!meal || typeof meal !== 'string' || meal.trim().length === 0) {
      return res.status(400).json({ error: 'meal is required' });
    }

    try {
      // Normalize the user's input first (correct spelling, expand abbreviations, etc.)
      let normalizedMeal = meal;
      try {
        normalizedMeal = await normalizeMeal(meal);
        console.log('Normalized meal:', normalizedMeal);
      } catch (normErr) {
        console.warn('normalizeMeal failed, falling back to original:', normErr?.message || normErr);
        normalizedMeal = meal;
      }

      // Get nutrition estimates for the normalized meal
      const nutrition = await estimateNutrition(normalizedMeal);
      const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

      // Save original + normalized values to DB
      const created = await Meal.create({
        original_meal: meal,
        meal_name: normalizedMeal,
        calories: nutrition.calories,
        protein_g: nutrition.protein_g,
        carbs_g: nutrition.carbs_g,
        fat_g: nutrition.fat_g,
        note: nutrition.note,
        date
      });

      return res.status(201).json(created);
    } catch (err) {
      console.error('POST /api/meals error:', err);
      return res.status(500).json({ error: err.message || 'failed' });
    }
  }

  if (req.method === 'GET') {
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    try {
      console.log('GET /api/meals - query.date:', req.query.date, 'computed date:', date);
      const meals = await Meal.find({ date }).sort({ created_at: -1 }).lean();
      console.log('GET /api/meals - found count:', (meals && meals.length) || 0);
      // for extra debugging, log first document id (if exists)
      if (meals && meals.length) console.log('GET /api/meals - first id:', meals[0]._id);
      const totals = meals.reduce(
        (acc, m) => {
          acc.calories += m.calories || 0;
          acc.protein_g += m.protein_g || 0;
          acc.carbs_g += m.carbs_g || 0;
          acc.fat_g += m.fat_g || 0;
          return acc;
        },
        { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
      );
      return res.json({ meals, totals });
    } catch (err) {
      console.error('GET /api/meals error:', err);
      return res.status(500).json({ error: err.message });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}