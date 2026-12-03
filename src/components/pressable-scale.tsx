import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/** Suit le réglage « Réduire les animations » du téléphone. */
export function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let isActive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (isActive) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      isActive = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

type PressableScaleProps = PressableProps & {
  className?: string;
  /** Style du conteneur animé (ex. `{ flex: 1 }` dans une rangée). */
  wrapperStyle?: StyleProp<ViewStyle>;
};

/**
 * Retour visuel dès l'appui (pas au relâchement) : l'élément se contracte à 97 %
 * avec un ressort amorti sans rebond, interrompable à tout moment.
 */
export function PressableScale({
  wrapperStyle,
  onPressIn,
  onPressOut,
  ...props
}: PressableScaleProps) {
  const [scale] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();

  const springTo = (toValue: number) => {
    if (reduceMotion) return;
    // Amortissement critique (ζ ≈ 1) et réponse ≈ 0,25 s : aucun rebond.
    Animated.spring(scale, {
      toValue,
      stiffness: 600,
      damping: 49,
      mass: 1,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={[wrapperStyle, { transform: [{ scale }] }]}>
      <Pressable
        {...props}
        onPressIn={(event) => {
          springTo(0.97);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          springTo(1);
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
