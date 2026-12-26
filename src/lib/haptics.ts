export type HapticKind = 'task' | 'habit' | 'undo' | 'celebrate';

export function triggerCompletionHaptic(kind: HapticKind = 'task'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    switch (kind) {
      case 'task':
        navigator.vibrate([18, 28, 12]);
        break;
      case 'habit':
        navigator.vibrate([22, 24, 18]);
        break;
      case 'celebrate':
        navigator.vibrate([20, 30, 20, 30, 35]);
        break;
      case 'undo':
        navigator.vibrate(10);
        break;
    }
  } catch {
    // Ignore on WebViews or browsers that block vibration API
  }
}
