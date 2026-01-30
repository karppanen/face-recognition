const model = {
  MODEL_PATH: "/models", // public/models
  MATCH_THRESHOLD: 0.50, // lebih kecil = lebih ketat
  LOOP_FPS: 10, // hemat CPU
  MIN_SCORE: 0.7, // 0..1
  MIN_FACE_SIZE: 80, // px
  ATTENDANCE_COOLDOWN_MS: 5000, // 5 detik
  SOUND_ATTENDANCE_SUCCESS: "/sounds/anime-wow-sound-effect-mp3cut.mp3",
  SOUND_ATTENDANCE_FAIL: "/sounds/shocked-sound-effect.mp3",
};

export default model;
