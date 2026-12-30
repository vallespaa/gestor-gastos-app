import { Ionicons, MaterialIcons } from '@expo/vector-icons';

// The icons on screen, and those among them that their set does not have. A new
// version of @expo/vector-icons can rename one, and the app would show a "?".
export const iconsIn = (root) =>
  [Ionicons, MaterialIcons].flatMap((Icon) =>
    root
      .findAllByType(Icon)
      .map(({ props: { name } }) => ({ name, exists: name in Icon.glyphMap })),
  );
export const missingIn = (root) =>
  iconsIn(root).flatMap(({ name, exists }) => (exists ? [] : [name]));
