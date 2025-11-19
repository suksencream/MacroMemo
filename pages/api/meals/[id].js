/**
 * pages/api/meals/[id].js
 * DELETE /api/meals/:id
 * PUT    /api/meals/:id
 */
const connectToDatabase = require('../../../lib/mongodb');
const Meal = require('../../../models/Meal');

export default async function handler(req, res) {
  await connectToDatabase();
  const { id } = req.query;

  if (req.method === 'DELETE') {
    try {
      await Meal.findByIdAndDelete(id);
      return res.status(204).end();
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === 'PUT') {
    const updates = req.body;
    try {
      const updated = await Meal.findByIdAndUpdate(id, updates, { new: true });
      return res.json(updated);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  res.setHeader('Allow', ['DELETE', 'PUT']);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}