import { useEffect, useMemo, useState } from "react";

// ---- 簡易プリセット（必要に応じて追加） ----
const PRESET_EXERCISES = [
  "Bench Press",
  "Squat",
  "Deadlift",
  "Overhead Press",
  "Barbell Row",
  "Lat Pulldown",
  "Leg Press",
  "Dumbbell Curl",
  "Triceps Pushdown",
  "Plank",
];

// ---- 型の目安 ----
// Workout = { id, date, note, exercises: Exercise[], created_at }
// Exercise = { id, name, sets: Set[] }
// Set = { id, weight_kg, reps, rpe }

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function todayStr() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const STORAGE_KEY = "workouts_v1";

export default function App() {
  // 入力フォーム用ステート
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState("");
  const [exercises, setExercises] = useState([
    { id: uid(), name: "Bench Press", sets: [{ id: uid(), weight_kg: "", reps: "", rpe: "" }] },
  ]);

  // 保存済み一覧
  const [workouts, setWorkouts] = useState([]);

  // 編集中のワークアウトID（nullなら新規）
  const [editingId, setEditingId] = useState(null);

  // 初回ロード
  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setWorkouts(JSON.parse(raw));
      } catch (_) {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  // 自動保存
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
  }, [workouts]);

  // 合計ボリューム計算
  const totalVolume = useMemo(() => {
    return exercises.reduce((acc, ex) => {
      return (
        acc +
        ex.sets.reduce((sacc, s) => {
          const w = parseFloat(s.weight_kg || 0);
          const r = parseInt(s.reps || 0);
          return sacc + (isFinite(w) && isFinite(r) ? w * r : 0);
        }, 0)
      );
    }, 0);
  }, [exercises]);

  function addExercise(name = "") {
    setExercises((prev) => [
      ...prev,
      { id: uid(), name, sets: [{ id: uid(), weight_kg: "", reps: "", rpe: "" }] },
    ]);
  }

  function removeExercise(id) {
    setExercises((prev) => prev.filter((e) => e.id !== id));
  }

  function updateExerciseName(id, name) {
    setExercises((prev) => prev.map((e) => (e.id === id ? { ...e, name } : e)));
  }

  function addSet(exId) {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId
          ? { ...e, sets: [...e.sets, { id: uid(), weight_kg: "", reps: "", rpe: "" }] }
          : e
      )
    );
  }

  function removeSet(exId, setId) {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e
      )
    );
  }

  function updateSet(exId, setId, field, value) {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId
          ? {
              ...e,
              sets: e.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)),
            }
          : e
      )
    );
  }

  function clearForm() {
    setDate(todayStr());
    setNote("");
    setExercises([{ id: uid(), name: "Bench Press", sets: [{ id: uid(), weight_kg: "", reps: "", rpe: "" }] }]);
    setEditingId(null);
  }

  function loadWorkoutToForm(w) {
    setDate(w.date);
    setNote(w.note || "");
    setExercises(
      w.exercises.map((e) => ({
        id: uid(),
        name: e.name,
        sets: e.sets.map((s) => ({
          id: uid(),
          weight_kg: String(s.weight_kg ?? ""),
          reps: String(s.reps ?? ""),
          rpe: s.rpe == null ? "" : String(s.rpe),
        })),
      }))
    );
  }

  function editWorkout(w) {
    setEditingId(w.id);
    loadWorkoutToForm(w);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bumpAllWeights(delta) {
    setExercises((prev) =>
      prev.map((e) => ({
        ...e,
        sets: e.sets.map((s) => ({
          ...s,
          weight_kg: s.weight_kg === "" ? "" : String((parseFloat(s.weight_kg) || 0) + delta),
        })),
      }))
    );
  }

  function loadLastWorkout() {
    if (workouts.length === 0) {
      alert("前回の記録がありません");
      return;
    }
    const last = workouts[0]; // 直近を想定（降順で保存している）
    loadWorkoutToForm(last);
  }

  function upsertWorkout() {
    // セットが1つ以上、かつ重量・回数が入っているか簡易チェック
    const hasValidSet = exercises.some((e) =>
      e.sets.some((s) => s.weight_kg !== "" && s.reps !== "")
    );
    if (!hasValidSet) {
      alert("セットを1つ以上入力してください");
      return;
    }

    const normalized = {
      id: editingId ?? uid(),
      date,
      note,
      exercises: exercises.map((e) => ({
        name: e.name,
        sets: e.sets
          .filter((s) => s.weight_kg !== "" && s.reps !== "")
          .map((s) => ({
            weight_kg: Number(s.weight_kg),
            reps: Number(s.reps),
            rpe: s.rpe === "" ? null : Number(s.rpe),
          })),
      })),
      created_at: editingId
        ? workouts.find((x) => x.id === editingId)?.created_at || new Date().toISOString()
        : new Date().toISOString(),
    };

    if (editingId) {
      // 更新
      setWorkouts((prev) =>
        [normalized, ...prev.filter((w) => w.id !== editingId)]
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      );
      alert("更新しました！");
    } else {
      // 新規
      setWorkouts((prev) => [normalized, ...prev]);
      alert("保存しました！");
    }
    clearForm();
  }

  function deleteWorkout(id) {
    if (!confirm("この記録を削除しますか？")) return;
    setWorkouts((prev) => prev.filter((w) => w.id !== id));
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={{ margin: 0 }}>筋トレ記録（ローカル版）</h1>
        <p style={{ margin: 0, opacity: 0.8 }}>Step 2→3: ローカル保存 + 前回複製 / 編集対応</p>
      </header>

      <section style={styles.card}>
        <h2>今日の記録 {editingId ? <span style={styles.badge}>編集モード</span> : null}</h2>
        <div style={styles.toolbar}>
          <button onClick={loadLastWorkout} style={styles.btn}>⤵ 前回を読み込む</button>
          <button onClick={() => bumpAllWeights(2.5)} style={styles.btn}>+2.5kg</button>
          <button onClick={() => bumpAllWeights(-2.5)} style={styles.btn}>-2.5kg</button>
        </div>

        <div style={styles.row}>
          <label style={styles.label}>日付</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={styles.input} />
        </div>
        <div style={styles.row}>
          <label style={styles.label}>メモ</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="胸トレ重め / 仕上げ高回数 など" style={styles.input} />
        </div>

        <h3>種目</h3>
        {exercises.map((ex) => (
          <div key={ex.id} style={styles.exerciseBox}>
            <div style={styles.row}>
              <label style={styles.label}>種目名</label>
              <input
                type="text"
                value={ex.name}
                onChange={(e) => updateExerciseName(ex.id, e.target.value)}
                list="exercise-list"
                placeholder="Bench Press など"
                style={styles.input}
              />
              <datalist id="exercise-list">
                {PRESET_EXERCISES.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <button onClick={() => removeExercise(ex.id)} style={styles.ghostBtn}>
                🗑️
              </button>
            </div>

            <table style={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>重量(kg)</th>
                  <th>回数</th>
                  <th>RPE</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {ex.sets.map((s, idx) => (
                  <tr key={s.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <input
                        type="number"
                        inputMode="decimal"
                        value={s.weight_kg}
                        onChange={(e) => updateSet(ex.id, s.id, "weight_kg", e.target.value)}
                        placeholder="60"
                        style={styles.cellInput}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.reps}
                        onChange={(e) => updateSet(ex.id, s.id, "reps", e.target.value)}
                        placeholder="8"
                        style={styles.cellInput}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.5"
                        value={s.rpe}
                        onChange={(e) => updateSet(ex.id, s.id, "rpe", e.target.value)}
                        placeholder="8.5"
                        style={styles.cellInput}
                      />
                    </td>
                    <td>
                      <button onClick={() => removeSet(ex.id, s.id)} style={styles.ghostBtn}>✖</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => addSet(ex.id)} style={styles.btn}>+ セット追加</button>
            </div>
          </div>
        ))}

        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button onClick={() => addExercise("")} style={styles.btn}>+ 種目追加</button>
          <select onChange={(e) => { if (e.target.value) { addExercise(e.target.value); e.target.value = ""; } }} defaultValue="" style={styles.select}>
            <option value="" disabled>プリセットから追加</option>
            {PRESET_EXERCISES.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
        </div>

        <div style={{ marginTop: 12, fontWeight: 600 }}>合計ボリューム: {Math.round(totalVolume)} kg</div>

        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button onClick={upsertWorkout} style={styles.primaryBtn}>{editingId ? "更新" : "保存"}</button>
          <button onClick={clearForm} style={styles.ghostBtn}>クリア</button>
        </div>
      </section>

      <section style={styles.card}>
        <h2>記録一覧</h2>
        {workouts.length === 0 ? (
          <p style={{ opacity: 0.7 }}>まだ記録はありません。上のフォームから保存してね。</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
            {workouts.map((w) => (
              <li key={w.id} style={styles.workoutItem}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{w.date}</div>
                    <div style={{ opacity: 0.8 }}>{w.note || ""}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => editWorkout(w)} style={styles.btn}>編集</button>
                    <button onClick={() => deleteWorkout(w.id)} style={styles.ghostBtn}>削除</button>
                  </div>
                </div>
                <div style={{ marginTop: 6 }}>
                  {w.exercises.map((ex, i) => (
                    <div key={i} style={{ marginBottom: 6 }}>
                      <div style={{ fontWeight: 600 }}>{ex.name}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {ex.sets.map((s, j) => (
                          <span key={j} style={styles.chip}>
                            {s.weight_kg}kg × {s.reps}{typeof s.rpe === "number" ? ` @${s.rpe}` : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer style={{ textAlign: "center", opacity: 0.6, marginBottom: 24 }}>
        <small>次のStepで Supabase に保存 & グラフ化（Recharts）に進めよう</small>
      </footer>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: 920,
    margin: "0 auto",
    padding: 16,
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
    color: "#111",
    lineHeight: 1.5,
  },
  header: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    margin: "16px 0 8px",
  },
  card: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    margin: "12px 0",
    boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
    background: "#fff",
  },
  toolbar: { display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap" },
  row: { display: "flex", gap: 8, alignItems: "center", margin: "6px 0" },
  label: { width: 64, fontWeight: 600 },
  input: { flex: 1, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 },
  select: { padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 },
  table: {
    width: "100%",
    borderCollapse: "separate",
    borderSpacing: 0,
    margin: "8px 0",
  },
  cellInput: { width: "100%", padding: "6px 8px", border: "1px solid #d1d5db", borderRadius: 6 },
  ghostBtn: {
    padding: "8px 10px",
    border: "1px solid #e5e7eb",
    background: "#fafafa",
    borderRadius: 8,
    cursor: "pointer",
  },
  btn: {
    padding: "8px 12px",
    border: "1px solid #d1d5db",
    background: "#f3f4f6",
    borderRadius: 8,
    cursor: "pointer",
  },
  primaryBtn: {
    padding: "10px 14px",
    border: "1px solid #2563eb",
    background: "#3b82f6",
    color: "white",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
  },
  exerciseBox: {
    border: "1px solid #e5e7eb",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    background: "#fff",
  },
  workoutItem: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 12,
    background: "#fff",
  },
  chip: {
    display: "inline-block",
    padding: "4px 8px",
    borderRadius: 9999,
    background: "#f3f4f6",
    border: "1px solid #e5e7eb",
    fontSize: 14,
  },
  badge: {
    marginLeft: 8,
    padding: "2px 8px",
    borderRadius: 9999,
    background: "#eef2ff",
    border: "1px solid #c7d2fe",
    fontSize: 12,
  },
};
