import { Pressable } from 'react-native';

// To look for buttons with findAllByType(). React Native exports Pressable as
// memo() of a plain function, and the test renderer gives such a component the
// type of the function inside, not the exported one.
export const PressableType = Pressable.type;
