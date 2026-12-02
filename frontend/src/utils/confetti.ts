import confetti from 'canvas-confetti';

/**
 * Confetti animation utility for celebrating task completions and achievements
 */
export class ConfettiAnimations {
  /**
   * Basic confetti burst for task completion
   */
  static taskComplete() {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#4169E1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
    });
  }

  /**
   * Celebration confetti for completing multiple tasks or important milestones
   */
  static celebration() {
    const duration = 3000;
    const animationEnd = Date.now() + duration;
    const defaults = { 
      startVelocity: 30, 
      spread: 360, 
      ticks: 60, 
      zIndex: 0,
      colors: ['#4169E1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']
    };

    function randomInRange(min: number, max: number) {
      return Math.random() * (max - min) + min;
    }

    const interval = setInterval(function() {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        return clearInterval(interval);
      }

      const particleCount = 50 * (timeLeft / duration);
      
      // Since particles fall down, start a bit higher than random
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }
      });
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }
      });
    }, 250);
  }

  /**
   * Subtle confetti for small achievements
   */
  static subtle() {
    confetti({
      particleCount: 50,
      spread: 45,
      origin: { y: 0.7 },
      colors: ['#4169E1', '#10b981'],
      scalar: 0.8
    });
  }

  /**
   * Fireworks-style confetti for major achievements
   */
  static fireworks() {
    const duration = 2000;
    const animationEnd = Date.now() + duration;

    const interval = setInterval(function() {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        return clearInterval(interval);
      }

      confetti({
        particleCount: 100,
        startVelocity: 30,
        spread: 360,
        origin: {
          x: Math.random(),
          y: Math.random() - 0.2
        },
        colors: ['#4169E1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']
      });
    }, 200);
  }

  /**
   * School-themed confetti with academic colors
   */
  static academic() {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 },
      colors: ['#1e40af', '#059669', '#dc2626', '#7c3aed', '#ea580c'],
      shapes: ['square', 'circle'],
      scalar: 1.2
    });
  }

  /**
   * Weekly plan completion celebration
   */
  static weeklyPlanComplete() {
    // Multiple bursts for completing a weekly plan
    setTimeout(() => this.taskComplete(), 0);
    setTimeout(() => this.subtle(), 300);
    setTimeout(() => this.taskComplete(), 600);
  }

  /**
   * Custom confetti with specific options
   */
  static custom(options: confetti.Options) {
    confetti(options);
  }
}

/**
 * Quick access functions for common confetti animations
 */
export const triggerTaskCompleteConfetti = () => ConfettiAnimations.taskComplete();
export const triggerCelebrationConfetti = () => ConfettiAnimations.celebration();
export const triggerSubtleConfetti = () => ConfettiAnimations.subtle();
export const triggerFireworksConfetti = () => ConfettiAnimations.fireworks();
export const triggerAcademicConfetti = () => ConfettiAnimations.academic();
export const triggerWeeklyPlanCompleteConfetti = () => ConfettiAnimations.weeklyPlanComplete();

/**
 * Default export for task completion (most common use case)
 */
export default triggerTaskCompleteConfetti;
