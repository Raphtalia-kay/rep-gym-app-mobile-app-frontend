export type TemplateExercise = {
  exerciseName: string
  sets: number
  reps: number
  weight: number
}

export type WorkoutTemplate = {
  id: string
  name: string
  desc: string
  color: string
  exercises: TemplateExercise[]
}

// Used to pass template selection back to workout screen on router.back()
export const templateSelection = { pending: null as string | null }

export const WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'push',
    name: 'Push Day',
    desc: 'Chest · Shoulders · Triceps',
    color: '#A3E635',
    exercises: [
      { exerciseName: 'Bench Press', sets: 4, reps: 8, weight: 60 },
      { exerciseName: 'Incline Dumbbell Press', sets: 3, reps: 10, weight: 20 },
      { exerciseName: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
      { exerciseName: 'Lateral Raise', sets: 3, reps: 15, weight: 10 },
      { exerciseName: 'Tricep Pushdown', sets: 3, reps: 12, weight: 25 },
    ],
  },
  {
    id: 'pull',
    name: 'Pull Day',
    desc: 'Back · Biceps',
    color: '#60A5FA',
    exercises: [
      { exerciseName: 'Deadlift', sets: 4, reps: 5, weight: 100 },
      { exerciseName: 'Pull-up', sets: 4, reps: 8, weight: 0 },
      { exerciseName: 'Barbell Row', sets: 3, reps: 10, weight: 60 },
      { exerciseName: 'Face Pull', sets: 3, reps: 15, weight: 20 },
      { exerciseName: 'Bicep Curl', sets: 3, reps: 12, weight: 15 },
    ],
  },
  {
    id: 'legs',
    name: 'Leg Day',
    desc: 'Quads · Hamstrings · Calves',
    color: '#FB923C',
    exercises: [
      { exerciseName: 'Squat', sets: 4, reps: 8, weight: 80 },
      { exerciseName: 'Romanian Deadlift', sets: 3, reps: 10, weight: 60 },
      { exerciseName: 'Leg Press', sets: 3, reps: 12, weight: 120 },
      { exerciseName: 'Leg Curl', sets: 3, reps: 12, weight: 40 },
      { exerciseName: 'Calf Raise', sets: 4, reps: 15, weight: 40 },
    ],
  },
  {
    id: 'upper',
    name: 'Upper Body',
    desc: 'Chest · Back · Shoulders · Arms',
    color: '#A78BFA',
    exercises: [
      { exerciseName: 'Bench Press', sets: 4, reps: 8, weight: 60 },
      { exerciseName: 'Barbell Row', sets: 4, reps: 8, weight: 60 },
      { exerciseName: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
      { exerciseName: 'Pull-up', sets: 3, reps: 8, weight: 0 },
      { exerciseName: 'Bicep Curl', sets: 2, reps: 12, weight: 15 },
      { exerciseName: 'Tricep Pushdown', sets: 2, reps: 12, weight: 25 },
    ],
  },
  {
    id: 'fullbody',
    name: 'Full Body',
    desc: 'Compound movements',
    color: '#FBBF24',
    exercises: [
      { exerciseName: 'Squat', sets: 3, reps: 10, weight: 70 },
      { exerciseName: 'Bench Press', sets: 3, reps: 10, weight: 60 },
      { exerciseName: 'Deadlift', sets: 3, reps: 8, weight: 80 },
      { exerciseName: 'Overhead Press', sets: 3, reps: 10, weight: 40 },
      { exerciseName: 'Pull-up', sets: 3, reps: 8, weight: 0 },
    ],
  },
]
