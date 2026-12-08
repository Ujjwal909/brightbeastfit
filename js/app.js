// 0. SUPABASE NAVBAR SYNC (SAFE CHECK)
async function syncAuthUI() {
  try {
    const authBtn = document.getElementById('authNavBtn');
    if (!authBtn || typeof supabaseClient === 'undefined') return;
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
      authBtn.textContent = 'Dashboard';
      authBtn.href = 'dashboard.html';
    }
  } catch (err) {
    console.warn('Auth UI sync skipped:', err.message);
  }
}
syncAuthUI();

// MOBILE MENU
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', () => {
    mainNav.classList.toggle('open');
  });

  document.querySelectorAll('nav a').forEach(link => {
    link.addEventListener('click', () => mainNav.classList.remove('open'));
  });
}

// 1. BMI & MACRO CALCULATOR LOGIC
const macroForm = document.getElementById('macroForm');

function calculateMetrics(saveToStorage = true) {
  const genderEl = document.getElementById('gender');
  if (!genderEl) return;

  const gender = genderEl.value;
  const age = parseFloat(document.getElementById('age').value);
  const height = parseFloat(document.getElementById('height').value);
  const weight = parseFloat(document.getElementById('weight').value);
  const activity = parseFloat(document.getElementById('activity').value);
  const goal = document.getElementById('goal').value;

  if (!age || !height || !weight) return;

  // BMI Calculation
  const heightM = height / 100;
  const bmi = (weight / (heightM * heightM)).toFixed(1);
  const bmiBadge = document.getElementById('bmiCat');
  document.getElementById('bmiVal').textContent = bmi;

  if (bmi < 18.5) {
    bmiBadge.textContent = 'Underweight';
    bmiBadge.style.background = 'rgba(234,179,8,0.16)';
    bmiBadge.style.color = '#eab308';
  } else if (bmi < 25) {
    bmiBadge.textContent = 'Optimal Athletic';
    bmiBadge.style.background = 'rgba(34,197,94,0.16)';
    bmiBadge.style.color = '#22c55e';
  } else if (bmi < 30) {
    bmiBadge.textContent = 'Overweight / Muscular';
    bmiBadge.style.background = 'rgba(255,87,34,0.18)';
    bmiBadge.style.color = '#ff5722';
  } else {
    bmiBadge.textContent = 'High Body Mass';
    bmiBadge.style.background = 'rgba(239,68,68,0.16)';
    bmiBadge.style.color = '#ef4444';
  }

  // Mifflin-St Jeor BMR & TDEE
  const bmr = gender === 'male'
    ? (10 * weight) + (6.25 * height) - (5 * age) + 5
    : (10 * weight) + (6.25 * height) - (5 * age) - 161;

  const tdee = Math.round(bmr * activity);
  let targetKcal = tdee;
  let proteinPerKg = 2.0;
  let adviceText = '';

  if (goal === 'cut') {
    targetKcal = Math.max(1300, tdee - 450);
    proteinPerKg = 2.2;
    adviceText = 'Deficit locked in for fat loss. Higher protein (2.2g/kg) preserves lean muscle mass while dropping body fat.';
  } else if (goal === 'bulk') {
    targetKcal = tdee + 350;
    proteinPerKg = 2.0;
    adviceText = 'Surplus locked in for lean hypertrophy. Prioritize 35–40g protein post-workout and track morning weight weekly.';
  } else {
    targetKcal = tdee;
    proteinPerKg = 1.9;
    adviceText = 'Maintenance calories set for body recomposition—gradually gain strength while keeping waist measurements tight.';
  }

  const proteinGrams = Math.round(weight * proteinPerKg);
  const fatGrams = Math.round((targetKcal * 0.25) / 9);
  const remainingKcal = Math.max(200, targetKcal - (proteinGrams * 4) - (fatGrams * 9));
  const carbGrams = Math.round(remainingKcal / 4);

  document.getElementById('targetKcal').textContent = `${targetKcal.toLocaleString('en-IN')} kcal`;
  document.getElementById('tdeeVal').textContent = `${tdee.toLocaleString('en-IN')} kcal`;
  document.getElementById('protVal').textContent = `${proteinGrams}g`;
  document.getElementById('carbVal').textContent = `${carbGrams}g`;
  document.getElementById('fatVal').textContent = `${fatGrams}g`;
  document.getElementById('goalAdvice').textContent = adviceText;

  if (saveToStorage) {
    localStorage.setItem('brightbeast_stats', JSON.stringify({ gender, age, height, weight, activity, goal }));

    if (typeof supabaseClient !== 'undefined') {
      supabaseClient.auth.getSession().then(async ({ data: { session } }) => {
        if (session) {
          const activeProf = JSON.parse(localStorage.getItem('bbf_active_profile') || 'null');
          const profName = activeProf ? activeProf.profile_name : 'Default Athlete';

          await supabaseClient.from('fitness_logs').insert({
            user_id: session.user.id,
            profile_name: profName,
            weight_kg: weight,
            height_cm: height,
            bmi: parseFloat(bmi),
            goal: goal,
            target_calories: targetKcal,
            protein_g: proteinGrams
          });
        }
      });
    }
  }
}

if (macroForm) {
  macroForm.addEventListener('submit', (e) => {
    e.preventDefault();
    calculateMetrics(true);
  });

  const savedStats = JSON.parse(localStorage.getItem('brightbeast_stats') || 'null');
  if (savedStats) {
    document.getElementById('gender').value = savedStats.gender;
    document.getElementById('age').value = savedStats.age;
    document.getElementById('height').value = savedStats.height;
    document.getElementById('weight').value = savedStats.weight;
    document.getElementById('activity').value = savedStats.activity;
    document.getElementById('goal').value = savedStats.goal;
  }
  calculateMetrics(false);
}

// 2. INDIAN DIET DATA & RENDERER
const dietDatabase = {
  veg: {
    cut: {
      title: 'Pure Vegetarian • Fat Loss Protocol',
      totals: '~1,820 kcal | 124g Protein | 190g Carbs | 52g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: 'Paneer Besan Chilla & Curd', items: ['2 Besan Chillas stuffed with 80g Low-Fat Paneer', '150g Homemade Dahi (Curd)', '1 Cup Black Coffee / Green Tea'], kcal: '440 kcal', prot: '31g P' },
        { time: 'Meal 2 • Lunch', name: 'Soya Chunks & Roti Thali', items: ['50g (dry weight) Soya Chunks Bhurji', '2 Whole Wheat Phulkas (no ghee)', '1 Bowl Dal Tadka + Cucumber Salad'], kcal: '520 kcal', prot: '38g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Fast Energy Fuel', items: ['1 Medium Banana', '10 Soaked Almonds', 'Black Coffee 30 mins before lifting'], kcal: '185 kcal', prot: '4g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Whey & Oats Recovery', items: ['1 Scoop Whey Protein in Water', '40g Rolled Oats with Cinnamon'], kcal: '275 kcal', prot: '30g P' },
        { time: 'Meal 5 • Dinner', name: 'Tofu / Paneer Stir-Fry Bowl', items: ['100g Grilled Paneer or Tofu with Bell Peppers', '1 Bowl Moong Dal Soup', 'Mint Chutney'], kcal: '400 kcal', prot: '21g P' }
      ]
    },
    bulk: {
      title: 'Pure Vegetarian • Lean Muscle Gain Protocol',
      totals: '~2,680 kcal | 148g Protein | 345g Carbs | 74g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: 'High-Calorie Oats & Peanut Bowl', items: ['80g Oats cooked in 300ml Toned Milk', '1 Tbsp Natural Peanut Butter + 1 Banana', '1 Scoop Whey Protein'], kcal: '690 kcal', prot: '42g P' },
        { time: 'Meal 2 • Lunch', name: 'Rajma Chawal & Paneer Power', items: ['1.5 Bowls Cooked Steamed Rice', '1 Bowl Thick Rajma Masala', '100g Paneer Bhurji + Salad'], kcal: '760 kcal', prot: '36g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Potato & Dahi Carb Load', items: ['2 Boiled Potatoes with Chaat Masala', '150g Dahi + Handful of Raisins'], kcal: '340 kcal', prot: '9g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Fast Whey Shake', items: ['1.5 Scoops Whey Protein in Chilled Water', '2 Rice Cakes or 1 Banana'], kcal: '290 kcal', prot: '36g P' },
        { time: 'Meal 5 • Dinner', name: 'Soya Keema & Ghee Rotis', items: ['50g Soya Granules Matar Keema', '3 Whole Wheat Rotis with 1 tsp Desi Ghee', '1 Glass Chaas (Buttermilk)'], kcal: '600 kcal', prot: '25g P' }
      ]
    }
  },
  egg: {
    cut: {
      title: 'Eggetarian • Fat Loss Protocol',
      totals: '~1,840 kcal | 135g Protein | 182g Carbs | 56g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: 'Masala Egg White Omelette', items: ['2 Whole Eggs + 4 Egg Whites Bhurji', '2 Multigrain Toast Slices', 'Black Coffee / Tea (no sugar)'], kcal: '410 kcal', prot: '32g P' },
        { time: 'Meal 2 • Lunch', name: 'Egg Curry & Roti Combo', items: ['3 Boiled Egg Whites + 1 Whole Egg Curry', '2 Phulkas + 1 Bowl Dal', 'Kachumber Salad'], kcal: '490 kcal', prot: '34g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Pre-Lift Primer', items: ['1 Apple or 1 Small Banana', '5 Walnuts'], kcal: '170 kcal', prot: '3g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Whey Isolate Recovery', items: ['1 Scoop Whey Protein in Water', '45g Masala Oats'], kcal: '290 kcal', prot: '31g P' },
        { time: 'Meal 5 • Dinner', name: 'Paneer & Boiled Egg Salad', items: ['4 Boiled Egg Whites + 70g Grilled Paneer', 'Sautéed Broccoli, Beans & Corn'], kcal: '480 kcal', prot: '35g P' }
      ]
    },
    bulk: {
      title: 'Eggetarian • Lean Muscle Gain Protocol',
      totals: '~2,720 kcal | 162g Protein | 338g Carbs | 78g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: '6-Egg Scramble & Oats', items: ['3 Whole Eggs + 3 Egg Whites Scramble', '2 Brown Breads + 60g Milk Oats'], kcal: '680 kcal', prot: '42g P' },
        { time: 'Meal 2 • Lunch', name: 'Egg Biryani & Raita Bowl', items: ['4 Boiled Eggs tossed in Spiced Basmati Rice', '1 Bowl Boondi/Cucumber Raita', 'Roasted Papad'], kcal: '740 kcal', prot: '38g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Banana Peanut Toast', items: ['2 Slices Whole Wheat Bread', '1.5 Tbsp Peanut Butter + 1 Banana'], kcal: '390 kcal', prot: '12g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Whey & Creatine Shake', items: ['1 Scoop Whey + 3g Creatine Monohydrate', '1 Banana'], kcal: '240 kcal', prot: '26g P' },
        { time: 'Meal 5 • Dinner', name: 'Paneer Bhurji & 3 Rotis', items: ['120g Paneer Bhurji with Peas', '3 Rotis + 1 Bowl Dal'], kcal: '670 kcal', prot: '44g P' }
      ]
    }
  },
  nonveg: {
    cut: {
      title: 'Non-Vegetarian • Fat Loss Protocol',
      totals: '~1,860 kcal | 158g Protein | 175g Carbs | 48g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: 'Eggs & Toast Lean Start', items: ['2 Whole Eggs + 3 Egg Whites Omelette', '2 Whole Wheat Toasts', '1 Cup Black Coffee'], kcal: '390 kcal', prot: '29g P' },
        { time: 'Meal 2 • Lunch', name: 'Tandoori Chicken Breast Thali', items: ['180g Grilled Chicken Breast (Tandoori spices)', '1.5 Bowls Steamed Rice + 1 Bowl Dal', 'Green Salad'], kcal: '560 kcal', prot: '54g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Clean Carb Boost', items: ['1 Medium Banana', '150g Low-Fat Dahi'], kcal: '190 kcal', prot: '7g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Whey Protein Shake', items: ['1 Scoop Whey Protein in Cold Water', '1 Rice Cake'], kcal: '165 kcal', prot: '26g P' },
        { time: 'Meal 5 • Dinner', name: 'Pepper Chicken & Veggies', items: ['160g Pan-Seared Chicken Breast', '1 Roti + Stir-Fried Veggies'], kcal: '555 kcal', prot: '42g P' }
      ]
    },
    bulk: {
      title: 'Non-Vegetarian • Lean Muscle Gain Protocol',
      totals: '~2,790 kcal | 184g Protein | 340g Carbs | 72g Fats',
      meals: [
        { time: 'Meal 1 • Breakfast', name: 'Athlete Egg & Oats Feast', items: ['3 Whole Eggs + 3 Egg Whites', '70g Oats with Milk & Honey'], kcal: '660 kcal', prot: '40g P' },
        { time: 'Meal 2 • Lunch', name: 'Homestyle Chicken Curry & Rice', items: ['220g Chicken Breast Curry', '2 Bowls Steamed Rice + 1 Bowl Dahi'], kcal: '820 kcal', prot: '62g P' },
        { time: 'Meal 3 • Pre-Workout', name: 'Sweet Potato & Banana', items: ['200g Roasted Shakarkandi (Sweet Potato)', '1 Banana + Black Coffee'], kcal: '310 kcal', prot: '5g P' },
        { time: 'Meal 4 • Post-Workout', name: 'Whey + Carbs Recovery', items: ['1 Scoop Whey Protein', '2 White/Brown Bread Slices with Jam'], kcal: '310 kcal', prot: '27g P' },
        { time: 'Meal 5 • Dinner', name: 'Grilled Chicken & 3 Rotis', items: ['180g Herb Grilled Chicken', '3 Whole Wheat Rotis + 1 Bowl Dal'], kcal: '690 kcal', prot: '50g P' }
      ]
    }
  }
};

let currentPref = 'veg';
let currentDGoal = 'cut';

function renderDiet() {
  const container = document.getElementById('mealsContainer');
  if (!container) return;

  const plan = dietDatabase[currentPref][currentDGoal];
  document.getElementById('dietTitle').textContent = plan.title;
  document.getElementById('dietTotals').textContent = plan.totals;

  container.innerHTML = plan.meals.map(m => `
    <div class="meal-card">
      <div>
        <span class="meal-time">${m.time}</span>
        <h3>${m.name}</h3>
        <ul class="meal-items">
          ${m.items.map(i => `<li>${i}</li>`).join('')}
        </ul>
      </div>
      <div class="meal-macro-bar">
        <span>${m.kcal}</span>
        <span style="color:var(--accent)">${m.prot}</span>
      </div>
    </div>
  `).join('');
}

document.querySelectorAll('#dietPrefGroup .pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#dietPrefGroup .pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentPref = btn.dataset.pref;
    renderDiet();
  });
});

document.querySelectorAll('#dietGoalGroup .pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#dietGoalGroup .pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentDGoal = btn.dataset.dgoal;
    renderDiet();
  });
});

renderDiet();

// 3. EXERCISE LIBRARY DATA & RENDERER
const exercises = [
  { name: 'Barbell Flat Bench Press', muscle: 'Chest', equip: 'Gym', sets: '4 Sets × 6–10 Reps • Rest 2 min', cue: 'Retract shoulder blades into the bench, keep wrists stacked over elbows, and lower bar to mid-chest.', mistake: 'Flaring elbows out at 90° and bouncing the bar off the sternum.' },
  { name: 'Incline Dumbbell Press', muscle: 'Chest', equip: 'Dumbbell', sets: '3 Sets × 8–12 Reps • Rest 90 sec', cue: 'Set bench to 30° incline. Press dumbbells up and slightly inward without clanking them together.', mistake: 'Setting bench too steep (45°+), turning it into a front shoulder press.' },
  { name: 'Weighted / Strict Push-Ups', muscle: 'Chest', equip: 'Bodyweight', sets: '4 Sets × 12–20 Reps • Rest 60 sec', cue: 'Keep glutes squeezed and ribs tucked down so your body moves as one rigid plank.', mistake: 'Letting lower back sag or stopping halfway down instead of full chest-to-floor range.' },
  { name: 'Lat Pulldown (Wide / Neutral)', muscle: 'Back', equip: 'Gym', sets: '4 Sets × 10–12 Reps • Rest 90 sec', cue: 'Drive elbows down toward your hips while keeping chest proud; pause 1 second at upper chest.', mistake: 'Swinging torso backward using momentum and pulling the bar behind the neck.' },
  { name: 'Single-Arm Dumbbell Row', muscle: 'Back', equip: 'Dumbbell', sets: '3 Sets × 10–12 Reps/side • Rest 75 sec', cue: 'Brace one hand on a bench, keep spine flat, and pull dumbbell back toward your hip pocket.', mistake: 'Twisting the torso violently upward to heave heavy weight with bicep momentum.' },
  { name: 'Pull-Ups / Chin-Ups', muscle: 'Back', equip: 'Bodyweight', sets: '4 Sets × Max Clean Reps • Rest 2 min', cue: 'Start from a dead hang, depress shoulders first, and pull until chin clears the bar.', mistake: 'Kipping legs or doing half-reps without locking out elbows at the bottom.' },
  { name: 'Barbell Back Squat', muscle: 'Legs', equip: 'Gym', sets: '4 Sets × 6–8 Reps • Rest 2.5 min', cue: 'Brace core with a deep breath, push knees out over toes, and descend until hip crease is below parallel.', mistake: 'Heels lifting off the floor or knees caving inward (valgus) out of the bottom.' },
  { name: 'Dumbbell Bulgarian Split Squat', muscle: 'Legs', equip: 'Dumbbell', sets: '3 Sets × 8–10 Reps/leg • Rest 90 sec', cue: 'Keep 80% of weight on front mid-foot, torso slightly leaned forward, and drop back knee straight down.', mistake: 'Standing too narrow like a tightrope, causing balance loss and knee strain.' },
  { name: 'Walking Lunges', muscle: 'Legs', equip: 'Bodyweight', sets: '3 Sets × 20 Steps • Rest 60 sec', cue: 'Take controlled medium strides, gently kiss back knee to floor, and drive up through front heel.', mistake: 'Short choppy steps that push front knee excessively past toes.' },
  { name: 'Seated Dumbbell Overhead Press', muscle: 'Shoulders', equip: 'Dumbbell', sets: '4 Sets × 8–12 Reps • Rest 90 sec', cue: 'Keep elbows slightly forward in the scapular plane (30°) and press overhead without arching lower back.', mistake: 'Over-arching lumbar spine when weight gets heavy, turning it into an incline press.' },
  { name: 'Dumbbell Lateral Raises', muscle: 'Shoulders', equip: 'Dumbbell', sets: '4 Sets × 12–15 Reps • Rest 60 sec', cue: 'Lead with elbows, raise arms out to shoulder height with a slight forward lean, and control the descent.', mistake: 'Shrugging traps up toward ears and swinging dumbbells using hip momentum.' },
  { name: 'EZ-Bar Bicep Curls', muscle: 'Arms', equip: 'Gym', sets: '3 Sets × 10–12 Reps • Rest 60 sec', cue: 'Pin elbows to your ribcage and curl smoothly until forearms squeeze against biceps.', mistake: 'Driving elbows forward at the top so front delts steal tension from the biceps.' },
  { name: 'Dumbbell Overhead Tricep Extension', muscle: 'Arms', equip: 'Dumbbell', sets: '3 Sets × 10–14 Reps • Rest 60 sec', cue: 'Keep upper arms vertical close to your ears and get a deep stretch behind the head before locking out.', mistake: 'Letting elbows flare wide apart during the upward press.' },
  { name: 'Hanging Leg Raises / RKC Plank', muscle: 'Core', equip: 'Bodyweight', sets: '3 Sets × 12–15 Reps • Rest 60 sec', cue: 'Posteriorly tilt your pelvis (curl tailbone up) rather than just swinging straight legs.', mistake: 'Using hip flexors to swing legs wildly without curling the lower spine.' }
];

let selectedMuscle = 'all';
let selectedEquip = 'all';

function renderExercises() {
  const container = document.getElementById('exerciseContainer');
  if (!container) return;

  const filtered = exercises.filter(ex => {
    const matchMuscle = selectedMuscle === 'all' || ex.muscle === selectedMuscle;
    const matchEquip = selectedEquip === 'all' || ex.equip === selectedEquip;
    return matchMuscle && matchEquip;
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div class="card" style="grid-column: 1/-1; text-align:center; color:var(--text-muted);">No exercises match this exact filter combination. Try switching equipment to "All Equipment".</div>`;
    return;
  }

  container.innerHTML = filtered.map(ex => `
    <div class="ex-card">
      <div class="ex-top">
        <div class="ex-tags">
          <span class="tag muscle">${ex.muscle}</span>
          <span class="tag">${ex.equip}</span>
        </div>
        <h3>${ex.name}</h3>
        <div class="ex-sets">${ex.sets}</div>
      </div>
      <div class="ex-body">
        <p class="ex-cue"><strong>Form Cue:</strong> ${ex.cue}</p>
        <div class="ex-mistake"><strong>Avoid Mistake:</strong> ${ex.mistake}</div>
      </div>
    </div>
  `).join('');
}

document.querySelectorAll('#muscleGroup .pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#muscleGroup .pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMuscle = btn.dataset.muscle;
    renderExercises();
  });
});

document.querySelectorAll('#equipGroup .pill').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#equipGroup .pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedEquip = btn.dataset.equip;
    renderExercises();
  });
});

renderExercises();

// 4. MODAL BOOKING LOGIC
const modal = document.getElementById('trialModal');
const closeModalBtn = document.getElementById('closeModal');
const selectedPlanText = document.getElementById('selectedPlanText');
const trialForm = document.getElementById('trialForm');
const modalToast = document.getElementById('modalToast');

if (modal && trialForm) {
  document.querySelectorAll('.open-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedPlanText.textContent = `Selected: ${btn.dataset.plan}`;
      modalToast.style.display = 'none';
      trialForm.reset();
      modal.classList.add('open');
    });
  });

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', () => modal.classList.remove('open'));
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  trialForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      full_name: document.getElementById('userName').value.trim(),
      phone: document.getElementById('userPhone').value.trim(),
      preferred_slot: document.getElementById('slotTime').value,
      selected_plan: selectedPlanText.textContent.replace('Selected: ', '')
    };

    if (typeof supabaseClient !== 'undefined') {
      const { error } = await supabaseClient.from('trial_bookings').insert(payload);
      if (error) {
        alert('Booking error: ' + error.message);
        return;
      }
    }

    modalToast.style.display = 'block';
    setTimeout(() => {
      modal.classList.remove('open');
    }, 2200);
  });
}