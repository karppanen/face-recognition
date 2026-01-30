const playSound = (path: string) => {
  try {
    const audio = new Audio(path);
    void audio.play();
  } catch {
    // ignore
  }
};
export { playSound };
