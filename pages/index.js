import { useEffect, useState } from 'react';

export default function Home() {
  const [mealInput, setMealInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meals, setMeals] = useState([]);
  const [totals, setTotals] = useState({ calories:0, protein_g:0, carbs_g:0, fat_g:0 });

  const fetchMeals = async () => {
    try {
      console.log('Calling GET /api/meals ...');
      const res = await fetch('/api/meals');
      if (!res.ok) {
        // Get body text for debugging
        const body = await res.text().catch(() => '<no-body>');
        console.error('GET /api/meals failed:', res.status, body);
        setError(`Failed to load meals (status ${res.status}). See console.`);
        return;
      }
      const data = await res.json();
      console.log('GET /api/meals response:', data);
      setMeals(data.meals || []);
      setTotals(data.totals || { calories:0, protein_g:0, carbs_g:0, fat_g:0 });
    } catch (err) {
      console.error('fetchMeals error (network):', err);
      setError(`Network error: ${err.message || String(err)}`);
    }
  };

  useEffect(() => { fetchMeals(); }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!mealInput.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meal: mealInput })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed');
      }
      const created = await res.json();
      setMeals(prev => [created, ...prev]);
      setTotals(prev => ({
        calories: prev.calories + (created.calories||0),
        protein_g: +(prev.protein_g + (created.protein_g||0)).toFixed(1),
        carbs_g: +(prev.carbs_g + (created.carbs_g||0)).toFixed(1),
        fat_g: +(prev.fat_g + (created.fat_g||0)).toFixed(1)
      }));
      setMealInput('');
    } catch (err) {
      setError(err.message);
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    try {
      await fetch(`/api/meals/${id}`, { method: 'DELETE' });
      setMeals(prev => prev.filter(m => m._id !== id));
      fetchMeals();
    } catch (e) { console.error(e); }
  };

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <h1>MacroMemo</h1>
      <p style={{ color: '#666' }}>Type a meal. Get calories & macros instantly.</p>

      <form onSubmit={handleAdd}>
        <input
          value={mealInput}
          onChange={(e) => setMealInput(e.target.value)}
          placeholder='Type a meal and press Enter!'
          style={{ width: '100%', padding: '12px', fontSize: 16, boxSizing:'border-box' }}
        />
      </form>

      <div style={{ marginTop: 8, minHeight: 24 }}>
        {loading ? <span>Estimating nutrition…</span> : error ? <span style={{ color: 'red' }}>{error}</span> : null}
      </div>

      <div style={{ marginTop: 20 }}>
        <h3>Today</h3>
        <div style={{ padding: 12, border: '1px solid #eee', marginBottom: 12, borderRadius: 8 }}>
          <strong>Calories:</strong> {totals.calories} kcal &nbsp; • &nbsp;
          <strong>Protein:</strong> {totals.protein_g} g &nbsp; • &nbsp;
          <strong>Carbs:</strong> {totals.carbs_g} g &nbsp; • &nbsp;
          <strong>Fat:</strong> {totals.fat_g} g
        </div>

        <div>
          {meals.map(m => (
            <div key={m._id} style={{ padding: 12, borderBottom: '1px solid #f0f0f0', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{m.meal_name}</div>
                <div style={{ color: '#666' }}>{m.note || ''}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700 }}>{m.calories} kcal</div>
                <div style={{ color: '#666' }}>P {m.protein_g}g • C {m.carbs_g}g • F {m.fat_g}g</div>
                <button onClick={() => handleDelete(m._id)} style={{ marginTop: 6 }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}