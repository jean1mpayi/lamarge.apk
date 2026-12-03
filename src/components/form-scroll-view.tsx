/**
 * Défilement des formulaires : le champ qui a le focus remonte au-dessus du clavier
 * (react-native-keyboard-controller, recommandé par Expo ; KeyboardProvider est dans app/_layout.tsx).
 * Les styles NativeWind (`className`, `contentContainerClassName`) y sont branchés une fois pour toutes.
 */
import { cssInterop } from "nativewind";
import type { ComponentProps } from "react";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

cssInterop(KeyboardAwareScrollView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});

export function FormScrollView(
  props: ComponentProps<typeof KeyboardAwareScrollView>,
) {
  return (
    <KeyboardAwareScrollView
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      {...props}
    />
  );
}
