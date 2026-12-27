// What a screen reader would get wrong in a rendered tree (toJSON()).

// React Native reads all the texts of a control without a label, icons included.
const textIn = (node) =>
  typeof node === 'string' ? node : (node.children ?? []).map(textIn).join('');
// With everything inside it.
export const isHidden = ({ props }) =>
  props.importantForAccessibility === 'no-hide-descendants' ||
  props.accessibilityElementsHidden === true ||
  props['aria-hidden'] === true;

// Android skips it, but not what it has inside.
const isSkipped = ({ props }) => props.importantForAccessibility === 'no';

const ROLES = ['button', 'tab', 'radio'];
const roleOf = ({ props }) => props.accessibilityRole ?? props.role;
const isField = ({ props }) => Boolean(props.onChangeText);
const isPicker = ({ type }) => /Picker$/.test(type);
const isPressable = ({ props }) => Boolean(props.onClick ?? props.onPress);
const ICON = /\p{Co}/u;

const visibleTextIn = (node) => {
  if (typeof node === 'string') return node;
  return isHidden(node)
    ? ''
    : (node.children ?? []).map(visibleTextIn).join('');
};

const problemOf = (node) => {
  const { accessibilityLabel: label } = node.props;
  // Its text or its example do not say what it is for.
  if (isField(node) || isPicker(node)) return label ? null : 'no name';
  if (!isPressable(node)) return null;

  const name = label ?? visibleTextIn(node);
  if (!name.trim()) return 'no name';
  if (ICON.test(name)) return 'an icon in its name';
  return ROLES.includes(roleOf(node)) ? null : 'no role';
};

const isControl = (node) =>
  isField(node) || isPicker(node) || isPressable(node);

const describe = (node, problem) =>
  `${problem}: ${node.type} "${node.props.accessibilityLabel ?? textIn(node)}"`;

// The controls of a tree, each with whether something hides it.
export const controlsIn = (node, hidden = false) => {
  if (Array.isArray(node))
    return node.flatMap((one) => controlsIn(one, hidden));
  if (!node || typeof node === 'string') return [];
  const nowHidden = hidden || isHidden(node);
  return [
    ...(isControl(node)
      ? [{ node, hidden: nowHidden || isSkipped(node) }]
      : []),
    ...controlsIn(node.children, nowHidden),
  ];
};

// Hiding a control is not a way to pass.
export const problemsIn = (tree) =>
  controlsIn(tree).flatMap(({ node, hidden }) => {
    const problem = hidden ? 'hidden' : problemOf(node);
    return problem ? [describe(node, problem)] : [];
  });

export const nameOf = ({ props, ...node }) =>
  props.accessibilityLabel ?? visibleTextIn({ props, ...node });
